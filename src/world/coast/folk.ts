import * as THREE from 'three';
import type { ColliderBox } from '../../types/world';
import { groundAsl } from '../districts/sio/kit';
import { buildSurfboard } from '../ocean/surfboard';
import { createKitMaterial, PartKit, scatter, type Spot } from '../propKit';
import { OCEAN_Y, sampleElevation } from '../terrain';
import type { Beat, Doing } from './acts';
import type { Extra } from './cast';
import { HANG } from './flight';
import type { Flight } from './flights';
import { createWing, harnessGeometry, LIMP } from './gliderMesh';
import { LOOKOUT } from './rim';
import { beachX } from './routes';

const WEST = -Math.PI / 2, EAST = Math.PI / 2, NORTH = Math.PI, DECK = 101.25;
/** Students who walked over from campus, in Triton shirts and hoodies. */
const NAVY = 0x182b49, GOLD = 0xd9a520, TRITON = ['tee_print', 'tee_f_print', 'hoodie'];
const student = (top: number, bag: number | null = null) => ({ wear: TRITON, top, bag });
const PILOT = { helmet: 0xf1f1ee, bag: 0x2d3d57 };

/** A routine written as name and seconds. */
const does = (...list: [Doing, number][]): Beat[] => list.map(([what, seconds]) => ({ do: what, for: seconds }));
/** Two people at work on their canopy, one showing the other. */
const LESSON = does(['talk', 7], ['brakes', 9], ['point', 3], ['talk', 6], ['harness', 7]), PRACTICE = does(['harness', 9], ['brakes', 14], ['watch', 3], ['stretch', 11]);
const CANOPY = does(['harness', 11], ['gather', 14], ['watch', 3], ['brakes', 9], ['sip', 11]);

/** Pilots, students, cafe guests and people watching from the deck, the logs and the lookout. */
export const GLIDERPORT_FOLK: Extra[] = [
  // Getting ready beside the canopies on the lawn.
  { who: 'pilot', x: -1317.5, z: -999, yaw: EAST, pose: 'stand', does: CANOPY, look: PILOT }, { who: 'instructor', x: -1312, z: -1005.6, yaw: 0.4, pose: 'point', does: LESSON, look: { helmet: 0xd8392b } },
  { who: 'instructor', x: -1322.4, z: -983.6, yaw: 0.3, pose: 'talk', does: LESSON, look: { helmet: 0x2a62b8, bag: 0x5b6470 } }, { who: 'student_pilot', x: -1321.9, z: -982, yaw: NORTH + 0.3, pose: 'crossed', does: PRACTICE, look: { helmet: 0xf1f1ee } }, { who: 'student_pilot', x: -1320.6, z: -983, yaw: -1.2, pose: 'stand', does: does(['brakes', 11], ['harness', 8], ['photo', 7], ['watch', 3]), look: { cap: 0x24262a } },
  { who: 'pilot', x: -1297.6, z: -1001.5, yaw: 2.3, pose: 'pocket', does: does(['harness', 10], ['gather', 13], ['talk', 6]) }, { who: 'pilot', x: -1296.2, z: -1002.9, yaw: -0.8, pose: 'talk', does: does(['talk', 8], ['sip', 11], ['point', 3], ['stretch', 11]) },
  { who: 'hang_pilot', x: -1300.4, z: -1065.6, yaw: EAST, pose: 'stand', does: does(['harness', 9], ['gather', 12], ['watch', 4], ['sip', 11]), look: { helmet: 0x23262c, mature: true } },
  // Folding chairs in the grass.
  { who: 'spectator', x: -1289.2, z: -993.6, yaw: WEST, seat: 0.42, pose: 'sit', skyward: true }, { who: 'spectator', x: -1289.4, z: -995, yaw: WEST - 0.2, seat: 0.42, pose: 'sit', skyward: true, look: { mature: true, cap: 0xdcd6c8 } }, { who: 'student', x: -1288.9, z: -996.6, yaw: WEST - 0.3, seat: 0.42, pose: 'sitPhone', look: student(GOLD) },
  // Along the logs and beside the patio.
  { who: 'spectator', x: -1258.4, z: -980.8, yaw: WEST - 0.5, pose: 'phone', skyward: true }, { who: 'spectator', x: -1246.4, z: -977.4, yaw: WEST - 0.6, pose: 'crossed', skyward: true }, { who: 'spectator', x: -1245.4, z: -978, yaw: WEST - 0.4, pose: 'stand', skyward: true }, { who: 'student', x: -1235.6, z: -964.6, yaw: 2.4, pose: 'talk', look: student(NAVY, 0x23262c) }, { who: 'student', x: -1234.6, z: -963.4, yaw: -0.8, pose: 'pocket', look: student(0xe8e4da) },
  { who: 'cafe', x: -1267.2, z: -975.6, yaw: 0.2, pose: 'think', look: { mature: true } }, { who: 'cafe', x: -1269.6, z: -975.4, yaw: 1.2, pose: 'phone' }, { who: 'hiker', x: -1252, z: -955.4, yaw: 2.9, pose: 'straps', look: { bag: 0x7a3b36 } },
  // Patio tables and deck.
  { who: 'cafe', x: -1275.9, z: -991.42, yaw: 0, seat: 0.46, pose: 'sit' }, { who: 'cafe', x: -1275.6, z: -989.6, yaw: NORTH, seat: 0.46, pose: 'talk' }, { who: 'student', x: -1272.2, z: -985.9, yaw: 0, seat: 0.46, pose: 'sitPhone', look: student(0x8a9399) }, { who: 'cafe', x: -1278.8, z: -982.9, yaw: 0, seat: 0.46, pose: 'sit' }, { who: 'cafe', x: -1278.6, z: -981.1, yaw: NORTH, seat: 0.46, pose: 'talk' },
  { who: 'cafe', x: -1291.1, z: -971.4, asl: DECK, yaw: WEST, pose: 'lean', skyward: true }, { who: 'spectator', x: -1289.8, z: -962.2, asl: DECK, yaw: WEST + 0.3, pose: 'stand', skyward: true }, { who: 'spectator', x: -1289.6, z: -963.3, asl: DECK, yaw: WEST - 0.2, pose: 'point', skyward: true }, { who: 'cafe', x: -1284.2, z: -962.6, asl: DECK, yaw: 0.5, pose: 'phone' },
  // The lookout and the head of the trail.
  { who: 'spectator', x: LOOKOUT.x - 0.45, z: LOOKOUT.z + 0.06, yaw: LOOKOUT.yaw, seat: 0.46, pose: 'sit' }, { who: 'spectator', x: LOOKOUT.x + 0.35, z: LOOKOUT.z - 0.2, yaw: LOOKOUT.yaw + 0.1, seat: 0.46, pose: 'sit', look: { mature: true } },
  { who: 'student', x: -1277.2, z: -859.6, yaw: -0.6, pose: 'point', look: student(GOLD, 0x2d3d57) }, { who: 'student', x: -1276.2, z: -859, yaw: -0.5, pose: 'stand', look: student(NAVY) }, { who: 'hiker', x: -1309.5, z: -897, yaw: WEST, pose: 'phone' }, { who: 'hiker', x: -1254, z: -839.6, yaw: NORTH + 0.3, pose: 'think', look: { bag: 0x3f5a4c } },
  { who: 'hiker', x: -1206, z: -906, yaw: 0, pose: 'straps', stroll: { to: [-1239, -874], pace: 1.25 } }, { who: 'hiker', x: -1262, z: -950, yaw: 0, pose: 'stand', stroll: { to: [-1286, -905], pace: 1.15 } },
  // A group from campus behind the logs, and two more on their way over.
  { who: 'student', x: -1241.2, z: -973.4, yaw: WEST - 0.4, pose: 'point', skyward: true, does: does(['point', 4], ['talk', 6], ['sip', 11], ['photo', 7]), look: { ...student(NAVY, 0x15171a), masculine: true } }, { who: 'student', x: -1240.3, z: -972.5, yaw: WEST - 0.6, pose: 'phone', skyward: true, does: does(['photo', 9], ['talk', 5], ['phone', 6], ['point', 3]), look: { ...student(0xf1f1ee, 0x7a3b36), masculine: false } }, { who: 'student', x: -1239.6, z: -971.3, yaw: WEST - 0.7, pose: 'straps', skyward: true, does: does(['sip', 11], ['photo', 6], ['talk', 7], ['watch', 3]), look: { ...student(GOLD, 0x3f5a4c), masculine: false } },
  { who: 'student', x: -1205, z: -907.4, yaw: 0, pose: 'straps', stroll: { to: [-1238, -875.4], pace: 1.25 }, look: { ...student(0x5a7ea3, 0x2d3d57), masculine: true } },
  // Two more throw a disc on the grass behind the logs.
  { who: 'student', x: -1255, z: -1003.5, yaw: 0, plays: { game: 'lawn_disc', kind: 'disc' }, look: { ...student(GOLD), masculine: true } }, { who: 'student', x: -1255, z: -993, yaw: NORTH, plays: { game: 'lawn_disc', kind: 'disc' }, look: { ...student(NAVY), masculine: false } },
];

const TOWELS: [z: number, asl: number, umbrella: number | null, color: number][] = [
  [-782, 2.9, 0xd8392b, 0xe9d9b0], [-779.4, 2.85, null, 0x3a86c8], [-748, 3.3, 0x2f7fc1, 0xf2efe6], [-712, 3.05, null, 0xd9574a], [-709.8, 3, null, 0xf0c04a], [-680, 3.4, 0xf0b325, 0x4aa79a], [-640, 3.5, null, 0x8a5fa8], [-865, 3.4, 0x3c9c74, 0xf2efe6], [236, 3.2, 0xe4572e, 0x3a86c8], [262, 3.2, null, 0xf0c04a],
];
type Look = NonNullable<Extra['look']>;
const BARE: Look = { headphones: null, cap: null, glasses: false };
const TEES = ['tee', 'tee_print', 'tee_f', 'tee_f_print'];
/** Men in trunks, from `hem` at mid-thigh (0.45) to the knee (0.76). */
const trunks = (bottom: number, hem: number, more: Look = {}): Look => ({ ...BARE, masculine: true, swim: { kind: 'trunks', hem }, bottom, ...more });
/** Women in a one-piece, with swim shorts over it when they have a colour. */
const swimsuit = (top: number, shorts: number | null = null, more: Look = {}): Look => ({ ...BARE, masculine: false, swim: { kind: 'suit', hem: shorts === null ? null : 0.46 }, top, bottom: shorts ?? undefined, ...more });
const rashGuard = (masculine: boolean, top: number, sleeve: number, bottom: number, more: Look = {}): Look => ({ ...BARE, masculine, swim: { kind: 'rash', hem: masculine ? 0.66 : 0.5, sleeve }, top, bottom, ...more });
const tee = (masculine: boolean, top: number, bottom: number, more: Look = {}): Look => ({ ...BARE, masculine, wear: TEES, swim: { kind: 'shirt', hem: masculine ? 0.7 : 0.52 }, top, bottom, ...more });
const STUDENT_TOWELS = new Set([3, 4, 5, 9]);
/** One look per towel, in the order of `TOWELS`. */
const BATHERS: Look[] = [
  trunks(0x1f5f8f, 0.6, { cap: 0xdcd6c8 }), swimsuit(0x1d2b44), trunks(0xc8452f, 0.48), rashGuard(false, 0x2a7f86, 0xe9e6dc, 0x23262c, { glasses: true }), trunks(0x3d6b4a, 0.72),
  tee(false, NAVY, 0x5a7ea3, { cap: 0xc7a13d, wear: TRITON }), trunks(0x24262c, 0.55, { mature: true, glasses: true }), swimsuit(0xa8323a, 0x23262c), trunks(0xe0a33a, 0.64), tee(true, GOLD, 0x1d3557, { wear: ['tee_print'] }),
];
const WETSUIT = { top: 0x14161a, bottom: 0x121418, shoes: 0x0e0f12, headphones: null, glasses: false, cap: null };
const DISC = { game: 'beach_disc', kind: 'disc' } as const;
const CASTLE = (): readonly [x: number, z: number] => [beachX(-757, 2.7), -757];
/** Boards laid on the sand while their owners look at the waves. */
const BOARDS = [{ z: -774.9, asl: 3, yaw: 0.3, length: 1.88, deck: 0xf4efe0, band: 0x2f7f93 }, { z: -743.9, asl: 2.6, yaw: -0.2, length: 1.95, deck: 0xe8e6de, band: 0xc4452f }];

/** Bathers near the foot of the trail and at the end of the road, walkers along the tide line and people paddling. */
export function beachFolk(): Extra[] {
  const folk: Extra[] = TOWELS.map(([z, asl], i) => ({ who: STUDENT_TOWELS.has(i) ? 'student' : 'sunbather', x: beachX(z, asl), z, yaw: WEST + (i % 3 - 1) * 0.25, seat: -0.005, pose: i % 3 === 1 ? 'sitPhone' : 'sit', look: BATHERS[i] }));
  const stand = (who: Extra['who'], z: number, asl: number, yaw: number, pose: Extra['pose'], look: Look): Extra => ({ who, x: beachX(z, asl), z, yaw, pose, look });
  folk.push(
    // Surfers reading the sets beside their boards.
    { ...stand('surfer', BOARDS[0].z - 0.62, BOARDS[0].asl, 0, 'stand', { ...WETSUIT, template: 'south_f2' }), does: does(['wax', 16], ['watch', 4], ['stretch', 11]) },
    { ...stand('surfer', BOARDS[1].z - 1.1, BOARDS[1].asl, WEST + 0.4, 'stand', { ...WETSUIT, template: 'black_m1' }), does: does(['stretch', 22], ['point', 3], ['talk', 5]) },
    { ...stand('surfer', BOARDS[1].z - 2.1, BOARDS[1].asl, WEST - 0.2, 'stand', { ...WETSUIT, template: 'black_f2' }), does: does(['talk', 5], ['stretch', 22], ['watch', 4]) },
    // A disc thrown up and down the beach.
    { ...stand('student', -699, 2.5, NORTH, 'stand', trunks(0x6a4c93, 0.52)), plays: DISC }, { ...stand('student', -689, 2.5, 0, 'stand', swimsuit(0x2f6f5e, 0x39424e)), plays: DISC },
    { ...stand('landed_pilot', -815, 2.4, EAST, 'stand', { helmet: 0xf1f1ee }), does: does(['gather', 15], ['harness', 8], ['phone', 8], ['stretch', 11]) },
  );
  const walk = (from: number, to: number, asl: number, pace: number, look: Look): Extra => ({ who: 'tide_walker', x: beachX(from, asl), z: from, yaw: 0, stroll: { to: [beachX(to, asl), to], pace }, look });
  folk.push(walk(-840, -790, 2.05, 1.3, trunks(0x2b3a55, 0.7)), walk(-839, -789, 2.2, 1.3, rashGuard(false, 0xe8e4da, 0x3d6f94, 0x2a3f5c)), walk(210, 262, 1.95, 1.25, tee(false, 0xc58d92, 0x3e4a58)), walk(-960, -905, 2.0, 2.6, trunks(0xb9502f, 0.45)));
  const spot = (z: number, asl: number): readonly [number, number] => [beachX(z, asl), z];
  // Someone looking for shells along the wet sand, stooping for each one.
  folk.push({ ...stand('tide_walker', -704, 1.9, WEST, 'stand', trunks(0x8fae5d, 0.56, { mature: true })), does: [[-704, 1.9], [-711, 1.7], [-717, 1.95], [-725, 1.75], [-714, 2.05]].flatMap(([z, asl]): Beat[] => [{ do: 'pick', for: 6, at: spot(z, asl) }, { do: 'watch', for: 2, at: spot(z, asl) }]) });
  // Paddling in the last of the waves, back and forth.
  folk.push(
    { ...stand('student', -795, 0, WEST + 0.3, 'stand', trunks(0x2f8f8a, 0.62)), does: [{ do: 'skim', for: 10, at: spot(-795, 0.05), yaw: WEST }, { do: 'pick', for: 5, at: spot(-797, 0.35), yaw: WEST }, { do: 'skim', for: 10, at: spot(-798, 0.05), yaw: WEST }] },
    { ...stand('student', -792.4, 0.05, NORTH - 0.5, 'stand', rashGuard(true, 0x23262c, 0xc8452f, 0x4a5568)), does: [{ do: 'scoop', for: 6, at: spot(-792.4, 0.1) }, { do: 'point', for: 3, at: spot(-790, -0.05), yaw: WEST }, { do: 'stretch', for: 11, at: spot(-788, 0.1), yaw: WEST }] },
    { ...stand('student', -722, 0, WEST - 0.2, 'stand', swimsuit(0x274690, 0x1f2023)), does: [{ do: 'scoop', for: 6, at: spot(-722, 0) }, { do: 'watch', for: 4, at: spot(-727, -0.1), yaw: WEST }, { do: 'skim', for: 10, at: spot(-724, 0.1), yaw: WEST }] },
    { ...stand('tide_walker', 248, 0.05, WEST, 'stand', trunks(0xd9b44a, 0.5)), does: [{ do: 'watch', for: 4, at: spot(248, 0) }, { do: 'scoop', for: 6, at: spot(252, 0.1) }, { do: 'stretch', for: 11, at: spot(245, 0.15), yaw: WEST }] },
  );
  // Friends from campus: two build a sandcastle, one sits with a drink and one takes pictures.
  const [cx, cz] = CASTLE();
  const beside = (dx: number, dz: number, look: Look, list: Beat[], more: Partial<Extra> = {}): Extra => ({ who: 'student', x: cx + dx, z: cz + dz, yaw: Math.atan2(-dx, -dz), pose: 'stand', look, does: list, ...more });
  folk.push(
    beside(0.58, 0.12, trunks(GOLD, 0.58), does(['build', 24], ['sip', 11], ['build', 18], ['stretch', 11])), beside(-0.42, 0.44, swimsuit(0x3a6ea5, NAVY), does(['build', 31], ['talk', 5], ['build', 15], ['photo', 6])),
    beside(1.1, -1.3, tee(true, NAVY, 0x8c8371, { wear: ['hoodie'] }), does(['sip', 12], ['talk', 6], ['photo', 7], ['phone', 9]), { seat: -0.045, pose: 'sit' }),
    beside(-0.9, -1.5, tee(false, GOLD, 0x23262c, { wear: ['tee_f_print'] }), does(['photo', 8], ['talk', 7], ['sip', 11], ['point', 3])),
  );
  // Four keep a ball in the air on the firm sand.
  const [bx, bz] = spot(-767, 2.35);
  const looks = [trunks(0x1f5f8f, 0.66), swimsuit(0xc8452f, 0x24262a), tee(true, NAVY, 0xd9a520, { wear: ['tee_print'] }), rashGuard(false, 0xe8e4da, 0x2a7f86, NAVY)];
  looks.forEach((look, i) => { const a = i * Math.PI / 2 + 0.4; folk.push({ who: 'student', x: bx + Math.sin(a) * 2.4, z: bz + Math.cos(a) * 2.4, yaw: a + Math.PI, pose: 'stand', look, plays: { game: 'beach_ball', kind: 'ball' } }); });
  return folk;
}

/** Canopies on the grass with their pilots' kit, folding chairs, towels and umbrellas. */
export function buildLayouts(fabric: THREE.Material, cord: THREE.Material): { group: THREE.Group; colliders: ColliderBox[] } {
  const group = new THREE.Group(), kit = createKitMaterial(0.85, 0), colliders: ColliderBox[] = [];
  group.name = 'coast_layouts';
  kit.side = THREE.DoubleSide;
  const lay = (x: number, z: number, yaw: number, flight: Pick<Flight, 'wing' | 'colors' | 'pattern'>): void => {
    const { wing, lines } = createWing(flight, fabric, cord), rig = new THREE.Group(), floor = sampleElevation(x, z);
    // The wing lies downwind of its pilot, tipped to the slope it covers.
    const back = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), far = sampleElevation(x + back.x * 7.4, z + back.z * 7.4);
    back.y = (far - floor) / 7.4;
    back.normalize();
    const side = new THREE.Vector3(-back.z, (sampleElevation(x - back.z * 4 + back.x * 7, z + back.x * 4 + back.z * 7) - sampleElevation(x + back.z * 4 + back.x * 7, z - back.x * 4 + back.z * 7)) / 8, back.x).normalize();
    const ahead = new THREE.Vector3().crossVectors(side, back).normalize();
    // Local +Z must face the sky here; the frame is mirrored on neither axis.
    if (ahead.y < 0) { side.negate(); ahead.negate(); }
    rig.matrixAutoUpdate = false;
    rig.matrix.makeBasis(side, back, ahead).setPosition(x, floor + HANG, z);
    for (const mesh of [wing, lines]) if (mesh) { mesh.morphTargetInfluences![LIMP] = 1; rig.add(mesh); }
    wing.receiveShadow = true;
    group.add(rig);
  };
  lay(-1319, -999.5, WEST, { wing: 'solo', colors: [0xf2b51d, 0xd9382c, 0x26303c], pattern: 'chevron' });
  lay(-1324, -982.6, WEST, { wing: 'tandem', colors: [0x2f8fd0, 0xf6f1e4, 0xe4572e], pattern: 'bars' });
  lay(-1299.5, -1002, WEST - 0.35, { wing: 'solo', colors: [0x6cae2f, 0xf3f0df, 0x23406f], pattern: 'tips' });
  const beach = beachX(-818, 3.1);
  lay(beach, -818, WEST, { wing: 'solo', colors: [0xe0531f, 0xf6f1e4, 0x1f5fc4], pattern: 'panel' });

  // A hang glider parked nose down beyond the launch spots.
  const delta = createWing({ wing: 'hang', colors: [0xf4f1e8, 0xd43a2a, 0x26407c], pattern: 'panel' }, fabric, cord).wing;
  delta.position.set(-1297, sampleElevation(-1297, -1066) + 0.72, -1066);
  delta.rotation.set(0.2, WEST, 0, 'YXZ');
  group.add(delta);
  colliders.push({ id: 'coast_parked_delta', cx: -1297, cy: delta.position.y + 0.3, cz: -1066, halfW: 0.9, halfH: 1.1, halfD: 0.9, rotY: 0, walkableTop: false, tag: 'glider' });

  const on = (x: number, z: number, yaw = 0, lift = 0): Spot => ({ x, y: sampleElevation(x, z) + lift, z, yaw });
  const pack = new PartKit().add(harnessGeometry(0x2c4d3c, 0x1b1d21).translate(0, 0.34, 0), 0x35424f).build();
  group.add(scatter(pack, kit, [on(-1315.8, -1001.4, 1), on(-1323.4, -980.2, 2.2), on(-1295, -1000.6, 0.4), on(-1290.6, -991.8, 1.8), on(-1291.4, -998.3, 2.9), on(-1301.4, -1063.8, 0.7), on(beach + 1, -815.6, 1)], 'coast_harnesses', { tint: (i) => [0xffffff, 0xff9a86, 0x9fd0ff, 0xffe08a][i % 4] }));
  const chair = new PartKit().box(0.5, 0.03, 0.46, 0, 0.41, 0, 0x2f63b5).box(0.5, 0.46, 0.03, 0, 0.68, -0.25, 0x2f63b5, -0.18);
  for (const x of [-0.27, 0.27]) chair.tube([[x, 0, 0.26], [x, 0.41, -0.2]], 0.013, 0xb9bdc0, 1, 5, true).tube([[x, 0, -0.26], [x, 0.62, 0.2]], 0.013, 0xb9bdc0, 1, 5, true).tube([[x, 0.62, 0.22], [x, 0.62, -0.24]], 0.016, 0x24272b, 1, 5, true);
  group.add(scatter(chair.build(), kit, [on(-1289.2, -993.6, WEST), on(-1289.4, -995, WEST - 0.2), on(-1288.9, -996.6, WEST - 0.3), on(-1290.2, -990.2, WEST + 0.4)], 'coast_chairs'));

  const towels = TOWELS.map(([z, asl]) => ({ x: beachX(z, asl) - 0.45, y: asl + OCEAN_Y, z, yaw: WEST })).map((s) => ({ ...s, y: groundAsl(s.x, s.z) + OCEAN_Y + 0.035 }));
  group.add(scatter(new PartKit().box(0.95, 0.02, 1.85, 0, 0, 0, 0xffffff).box(0.96, 0.021, 0.12, 0, 0.001, 0.6, 0xb8b8b8).box(0.96, 0.021, 0.12, 0, 0.001, -0.6, 0xb8b8b8).build(), kit, towels, 'beach_towels', { tint: (i) => TOWELS[i][3], castShadow: false }));
  const parasol = new PartKit().post(0.02, 0.02, 2.05, 0, 0, 0, 0xe8e6df);
  for (let k = 0; k < 8; k++) parasol.add(new THREE.ConeGeometry(1.05, 0.42, 3, 1, true, k * Math.PI / 4, Math.PI / 4).translate(0, 2.02, 0), k % 2 ? 0xffffff : 0xf0efe9);
  const shaded = TOWELS.flatMap(([, , umbrella], i) => umbrella === null ? [] : [{ i, umbrella }]);
  group.add(scatter(parasol.build(), kit, shaded.map(({ i }) => on(towels[i].x + 0.5, towels[i].z - 0.9, i, -0.05)), 'beach_umbrellas', { tint: (k) => shaded[k].umbrella }));
  for (const { z, asl, yaw, ...shape } of BOARDS) group.add(scatter(buildSurfboard({ ...shape, width: 0.49, thickness: 0.062, round: false }), kit, [on(beachX(z, asl), z, WEST + yaw, 0.09)], 'beach_boards'));
  // A sandcastle: a mound with four turned-out buckets, a taller keep and the bucket itself.
  const sand = 0xb39d76, damp = 0x9c8763, castle = new PartKit().post(0.2, 0.33, 0.1, 0, -0.03, 0, sand, 14).post(0.055, 0.075, 0.16, 0, 0.06, 0, damp, 10);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.5; castle.post(0.04, 0.056, 0.1, Math.sin(a) * 0.15, 0.05, Math.cos(a) * 0.15, damp, 9); }
  castle.post(0.085, 0.062, 0.15, 0.1, 0, -0.62, 0x2f7fc1, 12);
  group.add(scatter(castle.build(), kit, [on(...CASTLE())], 'beach_castle'));
  const cooler = new PartKit().box(0.5, 0.3, 0.32, 0, 0.16, 0, 0xffffff).box(0.52, 0.06, 0.34, 0, 0.33, 0, 0xe6e6e6);
  group.add(scatter(cooler.build(), kit, towels.filter((_, i) => i % 3 === 0).map((t) => on(t.x + 0.6, t.z + 0.85, 0.4)), 'beach_coolers', { tint: (i) => [0x2f7fc1, 0xd8392b, 0x3c9c74][i % 3] }));
  return { group, colliders };
}
