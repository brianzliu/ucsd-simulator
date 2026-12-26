/** The Siemens S700 of the Blue Line and the forty-foot electric bus of Triton Transit, modelled from photographs. */
import * as THREE from 'three';
import { Coach, type Opening, type Outline, press, type Pressing } from './coachwork';

/** A place to sit: the floor under the feet, and the way the seat faces in the body's own frame. */
export interface Seat { x: number; y: number; z: number; yaw: number }

export interface Body extends Pressing {
  seats: readonly Seat[];
  driver: Seat | null;
  /** Half length and half width that keep people out. */
  half: { x: number; z: number };
}

/** Top of the cushion above the floor. */
export const SEAT_M = 0.47;

const STEEL = 0xb6babd, YELLOW = 0xe9b800, WHITE = 0xdfe0dc, BLACK = 0x121417;
const { PI } = Math;

// ======================== TROLLEY ========================
const RED = 0xb00f1c, BURGUNDY = 0x8f1626;
export const TRAIN_FLOOR = 0.5;
const TRAIN: Outline = [[0.2, 1.27], [0.5, 1.32], [1.28, 1.325], [2.45, 1.315], [2.6, 1.31], [2.78, 1.3], [3.05, 1.25], [3.28, 1.08], [3.4, 0.7], [3.44, 0]];
/** Middles of the end sections, from the middle of a car. */
export const CAB_AT = 7.4;
/** Middle of a car to its tip. */
export const CAR_REACH = 13.05;

const trainColour = (y: number): number => (y < 0.5 ? 0x2a2b2e : y > 3.1 ? 0x25272b : RED);
const trainLining = (y: number): number => (y < 1.28 ? 0xcfd0cc : WHITE);

function trainRoom(coach: Coach, from: number, to: number): void {
  const { cabin, lamp } = coach, middle = (from + to) / 2, length = to - from;
  cabin.face([[-1.25, TRAIN_FLOOR, from], [1.25, TRAIN_FLOOR, from], [1.25, TRAIN_FLOOR, to], [-1.25, TRAIN_FLOOR, to]], [0, 1, 0], 0x4a4d50);
  cabin.face([[-1.25, 2.76, from], [1.25, 2.76, from], [1.25, 2.76, to], [-1.25, 2.76, to]], [0, -1, 0], 0xc9cac6);
  for (const x of [-0.72, 0.72]) {
    // Sloping cove with the lamp strip along its inner edge.
    cabin.face([[Math.sign(x) * 1.25, 2.5, from], [Math.sign(x) * 1.25, 2.5, to], [x, 2.74, to], [x, 2.74, from]], [-x, -1, 0], WHITE);
    lamp.box(0.16, 0.02, length - 0.1, x * 0.86, 2.745, middle, 0xfff6e4);
    cabin.box(0.08, 0.06, length - 0.1, x * 0.42, 2.73, middle, 0x3c3f42);
  }
}

function trainSeats(coach: Coach, rows: ReadonlyArray<readonly [z: number, ahead: boolean]>, seats: Seat[]): void {
  const zs = rows.map(([z]) => z), from = Math.min(...zs) - 0.35, to = Math.max(...zs) + 0.35, step = 0.1;
  for (const side of [-1, 1]) coach.cabin.box(0.98, step, to - from, side * 0.78, TRAIN_FLOOR + step / 2, (from + to) / 2, 0x46494c);
  for (const [z, ahead] of rows) for (const x of [-1.01, -0.56, 0.56, 1.01]) {
    const seat = { x, y: TRAIN_FLOOR + step, z, yaw: ahead ? 0 : PI };
    coach.seat(x, seat.y, z, seat.yaw, BURGUNDY, 0x8d9093);
    seats.push(seat);
  }
  // Grab rails from the seat backs over to the ceiling.
  for (const side of [-1, 1]) {
    for (const [z, ahead] of rows) {
      const back = z - (ahead ? 0.27 : -0.27);
      coach.cabin.tube([[side * 0.36, TRAIN_FLOOR + 1.1, back], [side * 0.33, 2.2, back], [side * 0.42, 2.72, back]], 0.016, STEEL, 6, 6);
    }
    coach.cabin.tube([[side * 0.46, 2.42, from], [side * 0.46, 2.42, to]], 0.016, STEEL);
  }
}

/** The looped yellow pole in the middle of a doorway. */
function loopPole(coach: Coach, z: number): void {
  const { cabin } = coach, low = TRAIN_FLOOR, wide = 0.1;
  cabin.tube([[0, low, z], [0, low + 0.55, z]], 0.02, YELLOW);
  for (const x of [-wide, wide]) cabin.tube([[0, low + 0.55, z], [x, low + 0.8, z], [x, low + 1.35, z], [0, low + 1.6, z]], 0.02, YELLOW, 6, 12);
  cabin.tube([[0, low + 1.6, z], [0, 2.4, z]], 0.02, YELLOW);
  cabin.tube([[-0.75, 2.5, z], [-0.4, 2.42, z], [0.4, 2.42, z], [0.75, 2.5, z]], 0.018, YELLOW, 6, 10);
}

function bogie(coach: Coach, z: number): void {
  const { paint } = coach;
  paint.box(1.9, 0.22, 2.1, 0, 0.3, z, 0x1b1d20);
  for (const dz of [-0.85, 0.85]) {
    paint.add(new THREE.CylinderGeometry(0.07, 0.07, 1.6, 8).rotateZ(PI / 2).translate(0, 0.29, z + dz), 0x2b2d30);
    for (const x of [-0.72, 0.72]) paint.add(new THREE.CylinderGeometry(0.29, 0.29, 0.12, 20).rotateZ(PI / 2).translate(x, 0.29, z + dz), 0x6c6f73);
  }
}

/** Half of a joint between two sections: a dark concertina you can walk through. */
function concertina(coach: Coach, z: number, way: 1 | -1): void {
  const end = z + way * 0.31, [from, to] = way > 0 ? [z, end] : [end, z];
  const skin: Outline = TRAIN.map(([y, u]) => [y, Math.max(0, u - 0.07)] as const);
  for (let k = 0; k < 3; k++) {
    const a = from + (to - from) * k / 3, b = from + (to - from) * (k + 1) / 3, m = (a + b) / 2;
    coach.shell(skin, a, m, [], () => 0x24272a, () => 0x33363a, 2.7, 0.5);
    coach.shell(skin.map(([y, u]) => [y, Math.max(0, u - 0.05)] as const), m, b, [], () => 0x16181a, () => 0x24272a, 2.7, 0.5);
  }
  coach.cabin.face([[-1.2, TRAIN_FLOOR, from], [1.2, TRAIN_FLOOR, from], [1.2, TRAIN_FLOOR, to], [-1.2, TRAIN_FLOOR, to]], [0, 1, 0], 0x7b7e80);
  coach.cabin.face([[-1.2, 2.7, from], [1.2, 2.7, from], [1.2, 2.7, to], [-1.2, 2.7, to]], [0, -1, 0], 0x33363a);
  // Portal between the bright cabin and the dark joint.
  for (const x of [-1, 1]) coach.cabin.box(0.2, 2.2, 0.06, x * 1.14, 1.6, z, 0xc4c5c1);
}

/** End section with a cab at +Z. `lights` tells the front of the train from its tail and from a coupled end. */
function cabSection(lights: 'front' | 'rear' | 'none'): Body {
  const coach = new Coach(), { paint, cabin, lamp } = coach, seats: Seat[] = [];
  const back = -4.4, front = 4.3, bulkhead = 2.95;
  coach.doorColour = RED;
  const openings: Opening[] = [
    { kind: 'door', from: -3.65, to: -2.3, low: 0.5, high: 2.6 },
    { kind: 'window', from: -2.1, to: -0.55, low: 1.28, high: 2.45 },
    { kind: 'window', from: -0.42, to: 1.13, low: 1.28, high: 2.45 },
    { kind: 'door', from: 1.35, to: 2.7, low: 0.5, high: 2.6 },
    { kind: 'window', from: 3.3, to: 4.15, low: 1.28, high: 2.45 },
  ];
  coach.shell(TRAIN, back, front, openings, trainColour, trainLining, 2.76, TRAIN_FLOOR);
  // Shoulders out to the screen: [height, half width, reach].
  const reach: Record<number, number> = { 0.2: 0.8, 0.5: 1.12, 1.28: 1.28, 2.45: 0.72, 2.6: 0.63, 2.78: 0.52, 3.05: 0.34, 3.28: 0.16, 3.4: 0.05, 3.44: 0 };
  const rows = TRAIN.map(([y, u]) => [y, u, reach[y]] as const);
  coach.nose(rows, front, 1, 2.6, (y, s) => (y < 0.5 ? 0x17181a : y > 1.28 && Math.abs(s) < 0.95 ? 0x15171a : y > 3.1 ? 0x25272b : RED), (y, s) => y > 1.28 && y < 2.45 && Math.abs(s) < 0.95);
  trainRoom(coach, back, bulkhead);
  trainSeats(coach, [[-1.8, true], [-1.05, true], [0.15, false], [0.9, false]], seats);
  loopPole(coach, -2.98);
  loopPole(coach, 2.02);
  concertina(coach, back, -1);
  bogie(coach, -0.45);

  // Burgundy wall of the cab, with a window in its door.
  const floor = TRAIN_FLOOR;
  for (const [x0, x1, y0, y1, hex] of [[-1.25, -0.32, floor, 2.76, BURGUNDY], [0.32, 1.25, floor, 1.4, BURGUNDY], [0.32, 0.42, 1.4, 2.4, 0xbfc2c4], [1.12, 1.25, 1.4, 2.4, BURGUNDY],
    [0.32, 1.25, 2.4, 2.76, BURGUNDY], [-0.32, 0.32, floor, 1.2, 0xc7c9ca], [-0.32, -0.2, 1.2, 2.4, 0xc7c9ca], [0.2, 0.32, 1.2, 2.4, 0xc7c9ca], [-0.32, 0.32, 2.4, 2.76, BURGUNDY]] as const) {
    cabin.box(x1 - x0, y1 - y0, 0.05, (x0 + x1) / 2, (y0 + y1) / 2, bulkhead, hex);
  }
  // Cab: floor, desk and the driver's chair.
  cabin.face([[-1.22, floor, bulkhead], [1.22, floor, bulkhead], [1.1, floor, 5.1], [-1.1, floor, 5.1]], [0, 1, 0], 0x303336);
  cabin.face([[-1.22, 2.7, bulkhead], [1.22, 2.7, bulkhead], [1.0, 2.7, 4.75], [-1.0, 2.7, 4.75]], [0, -1, 0], 0x55585b);
  cabin.soft(2.1, 0.5, 0.75, 0, 1.0, 4.75, 0x26292c, 0.12, 0.06);
  cabin.soft(0.9, 0.05, 0.4, 0, 1.28, 4.55, 0x111315, 0.35);
  coach.seat(0, floor + 0.12, 3.62, 0, 0x2d3134, 0x1d2022);

  // Lamp pods, coupler shroud, wipers, mirrors and roof gear.
  for (const x of [-1, 1]) {
    paint.soft(0.42, 0.17, 0.2, x * 0.78, 0.88, 5.12, 0x1a1c1f, 0, 0.04);
    if (lights === 'front') { lamp.soft(0.13, 0.1, 0.04, x * 0.72, 0.88, 5.225, 0xfffbea); lamp.soft(0.1, 0.1, 0.04, x * 0.88, 0.88, 5.215, 0xfff3cf); }
    if (lights === 'rear') lamp.soft(0.2, 0.1, 0.04, x * 0.76, 0.88, 5.225, 0xff1c16);
    paint.soft(0.1, 0.3, 0.2, x * 1.46, 2.1, 4.5, 0x15171a, 0, 0.04);
    paint.box(0.2, 0.04, 0.05, x * 1.38, 2.2, 4.42, 0x15171a);
    paint.tube([[x * 0.55, 1.3, 5.52], [x * 0.2, 1.95, 5.27]], 0.014, 0x0a0b0c);
  }
  paint.soft(1.5, 0.34, 0.5, 0, 0.42, 5.3, 0x17191b, 0, 0.08);
  for (const [z, d] of [[-2.6, 2.4], [1.0, 2.8]]) paint.soft(1.9, 0.3, d, 0, 3.52, z, 0x2f3236, 0, 0.05);
  const face = 'italic 800 SIZE "Helvetica Neue", Arial, sans-serif', plain = '600 SIZE "Helvetica Neue", Arial, sans-serif';
  for (const x of [-1, 1] as const) {
    coach.decals.push({ text: 'MTS', ink: '#ffffff', font: face, w: 0.72, h: 0.3, at: [x * 1.335, 0.9, 3.72], turn: x * PI / 2 });
    coach.decals.push({ text: 'UC San Diego Blue Line', ink: '#ffffff', font: plain, w: 1.9, h: 0.17, at: [x * 1.314, 2.69, -0.5], turn: x * PI / 2 });
  }
  coach.decals.push({ text: 'MTS', ink: '#ffffff', font: face, w: 0.62, h: 0.26, at: [0.0, 1.02, 5.59], turn: 0 });
  coach.decals.push({ text: '5021', ink: '#ffffff', font: plain, w: 0.5, h: 0.17, at: [0, 2.93, 4.79], turn: 0 });
  return { ...press(coach), seats, driver: { x: 0, y: floor + 0.12, z: 3.62, yaw: 0 }, half: { x: 1.33, z: 5.1 } };
}

function centreSection(): Body {
  const coach = new Coach(), { paint } = coach, seats: Seat[] = [], end = 2.4;
  coach.shell(TRAIN, -end, end, [
    { kind: 'window', from: -2.15, to: -0.1, low: 1.28, high: 2.45 }, { kind: 'window', from: 0.1, to: 2.15, low: 1.28, high: 2.45 },
  ], trainColour, trainLining, 2.76, TRAIN_FLOOR);
  trainRoom(coach, -end, end);
  trainSeats(coach, [[-1.85, true], [-1.05, true], [1.05, false], [1.85, false]], seats);
  concertina(coach, -end, -1);
  concertina(coach, end, 1);
  bogie(coach, 0);
  // Pantograph up to the contact wire, 5 m above the rail.
  const bar = 0x8a4038;
  paint.box(1.3, 0.1, 1.5, 0, 3.55, 0, 0x33363a);
  paint.tube([[0, 3.6, -0.6], [0, 4.25, 0.65]], 0.045, bar);
  for (const x of [-0.42, 0.42]) paint.tube([[0, 4.25, 0.65], [x, 4.92, -0.35]], 0.025, bar);
  for (const z of [-0.47, -0.23]) paint.tube([[-0.95, 4.8, z], [-0.7, 4.95, z], [0.7, 4.95, z], [0.95, 4.8, z]], 0.024, 0x3a3d40, 6, 10);
  return { ...press(coach), seats, driver: null, half: { x: 1.33, z: 2.75 } };
}

let train: { front: Body; rear: Body; coupled: Body; centre: Body } | null = null;
export function trainBodies(): NonNullable<typeof train> {
  return train ??= { front: cabSection('front'), rear: cabSection('rear'), coupled: cabSection('none'), centre: centreSection() };
}

// ======================== BUS ========================
export const BUS_FLOOR = 0.38;
const BUS: Outline = [[0.28, 1.25], [0.38, 1.27], [1.02, 1.275], [1.32, 1.275], [2.36, 1.265], [2.46, 1.262], [2.7, 1.25], [2.92, 1.18], [3.06, 1.0], [3.1, 0.5], [3.12, 0]];
export const FRONT_AXLE = 3.35, REAR_AXLE = -3.6, WHEEL = 0.47;
const GOLD = 0xf2c400, NAVY = 0x16294a, BLUE_CLOTH = 0x1f4377;

export function busBody(): Body {
  const coach = new Coach(), { paint, cabin, lamp } = coach, seats: Seat[] = [];
  const back = -5.95, front = 5.7, floor = BUS_FLOOR, deck = 0.76, stair = -2.05, ceiling = 2.7;
  coach.doorColour = 0x17191c;
  const pane = (from: number, to: number, side: 1 | -1): Opening => ({ kind: 'window', from, to, low: 1.32, high: 2.36, side });
  const wells: Opening[] = [FRONT_AXLE, REAR_AXLE].map((z) => ({ kind: 'well', from: z - 0.62, to: z + 0.62, low: 0.28, high: 1.02 }));
  coach.shell(BUS, back, front, [
    ...wells,
    pane(-5.6, -4.25, 1), pane(-4.15, -2.8, 1), pane(-2.7, -1.35, 1), pane(-1.25, 0.1, 1), pane(0.2, 1.55, 1), pane(1.65, 3.0, 1), pane(3.1, 4.15, 1), pane(4.4, 5.5, 1),
    pane(-5.6, -4.25, -1), pane(-4.15, -2.15, -1), { kind: 'door', from: -1.95, to: -0.75, low: 0.38, high: 2.46, side: -1 }, pane(-0.55, 0.75, -1), pane(0.85, 2.15, -1), pane(2.25, 3.45, -1),
    pane(3.55, 4.2, -1), { kind: 'door', from: 4.4, to: 5.5, low: 0.38, high: 2.46, side: -1 },
  ], (y) => (y < 1.32 ? GOLD : y < 2.46 ? 0x14161a : NAVY), (y) => (y < 1.32 ? 0x8f9498 : WHITE), ceiling, floor);

  const row = (power: number, r: Record<number, number>) => BUS.map(([y, u]) => [y, u, (r[y] ?? 0) * power] as const);
  coach.nose(row(1, { 0.28: 0.3, 0.38: 0.36, 1.02: 0.38, 1.32: 0.37, 2.36: 0.25, 2.46: 0.24, 2.7: 0.2, 2.92: 0.12, 3.06: 0.04 }), front, 1, 5,
    (y, s) => (y < 0.38 ? 0x17191c : y < 1.32 ? GOLD : y < 2.46 || (y < 2.75 && Math.abs(s) < 0.8) ? 0x14161a : NAVY), (y, s) => y > 1.32 && y < 2.36 && Math.abs(s) < 0.97);
  coach.nose(row(1, { 0.28: 0.1, 0.38: 0.12, 1.02: 0.14, 1.32: 0.14, 2.36: 0.12, 2.46: 0.12, 2.7: 0.1, 2.92: 0.05 }), back, -1, 9,
    (y, s) => (y < 0.38 ? 0x17191c : y < 1.32 ? GOLD : y < 2.36 && Math.abs(s) < 0.8 ? 0x1b1e22 : NAVY), () => false, 0x8f9498);

  // Round the wheel openings off, and close the wheel houses on the inside.
  for (const axle of [FRONT_AXLE, REAR_AXLE]) for (const side of [-1, 1] as const) {
    const u = side * 1.278;
    for (const way of [-1, 1]) {
      const e = axle + way * 0.62;
      paint.face([[u, 1.02, e], [u, 0.62, e], [u, 0.86, e - way * 0.14]], [side, 0, 0], GOLD);
      paint.face([[u, 1.02, e], [u, 0.86, e - way * 0.14], [u, 1.02, e - way * 0.4]], [side, 0, 0], GOLD);
    }
    cabin.soft(0.56, 0.72, 1.34, side * 0.95, floor + 0.36, axle, 0x565b60, 0, 0.05);
  }

  // Floor with the raised rear deck, ceiling and lamps.
  const plate = (y: number, a: number, b: number, up: 1 | -1, hex: number) => cabin.face([[-1.2, y, a], [1.2, y, a], [1.2, y, b], [-1.2, y, b]], [0, up, 0], hex);
  plate(floor, stair, front + 0.3, 1, 0x4a5058);
  plate(deck, back - 0.05, stair - 0.28, 1, 0x4a5058);
  cabin.box(2.4, (deck - floor) / 2, 0.28, 0, floor + (deck - floor) / 4, stair - 0.14, 0x4a5058);
  cabin.box(2.4, deck - floor, 0.02, 0, (floor + deck) / 2, stair - 0.28, 0x4a5058);
  for (const [y, z] of [[floor + (deck - floor) / 2, stair], [deck, stair - 0.27]]) cabin.box(2.4, 0.03, 0.05, 0, y - 0.005, z, YELLOW);
  plate(ceiling - 0.02, back, front + 0.15, -1, 0xd2d3cf);
  for (const x of [-1, 1]) {
    lamp.box(0.18, 0.02, 9.2, x * 0.62, ceiling - 0.03, -0.75, 0xfffaf0);
    cabin.face([[x * 1.2, 2.44, back], [x * 1.2, 2.44, 4.3], [x * 0.85, 2.67, 4.3], [x * 0.85, 2.67, back]], [-x, -1, 0], WHITE);
    cabin.tube([[x * 0.42, 2.3, -5.3], [x * 0.42, 2.3, 4.0]], 0.016, YELLOW);
    for (let z = -4.9; z < 4; z += 0.8) { cabin.box(0.012, 0.2, 0.03, x * 0.42, 2.2, z, 0x24272a); cabin.box(0.02, 0.09, 0.1, x * 0.42, 2.07, z, YELLOW); }
  }

  const bench = (y: number, z: number, xs: readonly number[]) => {
    for (const x of xs) { coach.seat(x, y, z, 0, BLUE_CLOTH, 0x4d5257); seats.push({ x, y, z, yaw: 0 }); }
  };
  const left = [0.55, 1.0], right = [-1.0, -0.55];
  for (const z of [2.2, 1.42, 0.64, -0.14, -0.92, -1.7]) bench(floor, z, left);
  for (const z of [2.2, 1.42, 0.64, -0.14]) bench(floor, z, right);
  for (const z of [-2.75, -3.5, -4.25, -5.0]) bench(deck, z, [...right, ...left]);
  bench(deck, -5.68, [-0.98, -0.5, 0, 0.5, 0.98]);
  for (const [x, z, y] of [[0.36, 1.95, floor], [-0.36, 1.95, floor], [0.36, 0.4, floor], [-0.36, 0.4, floor], [-0.36, -0.55, floor], [-0.62, -2.12, floor], [0.36, -1.95, floor], [0.36, -3.75, deck], [-0.36, -3.75, deck], [-0.5, 4.2, floor], [0.2, 4.2, floor]]) {
    cabin.tube([[x, y, z], [x, 2.68, z]], 0.018, YELLOW);
  }

  // Driver's corner: chair, wheel, dash, half screen and farebox.
  coach.seat(0.62, floor + 0.22, 4.62, 0, 0x2b2f33, 0x1d2022);
  cabin.box(0.7, 0.22, 0.7, 0.62, floor + 0.11, 4.62, 0x2b2f33);
  cabin.soft(1.1, 0.42, 0.4, 0.6, 1.12, 5.62, 0x24272a, 0.2, 0.05);
  cabin.add(new THREE.TorusGeometry(0.23, 0.02, 6, 20).rotateX(-1.05).translate(0.62, 1.33, 5.22), 0x121416);
  cabin.tube([[0.62, 1.0, 5.45], [0.62, 1.32, 5.22]], 0.03, 0x1b1d20);
  cabin.box(1.0, 1.05, 0.04, 0.72, floor + 0.52, 4.24, 0x565b60);
  cabin.soft(0.26, 0.95, 0.3, -0.02, floor + 0.47, 5.3, 0x33383d);
  cabin.box(1.25, 0.36, 0.05, 0, 2.48, 4.3, 0x24272a);

  // Lamps, bumpers, mirrors, bike rack, roof fairing and shut lines.
  for (const x of [-1, 1]) {
    lamp.soft(0.26, 0.13, 0.05, x * 0.88, 0.76, 6.055, 0xfffbea);
    lamp.soft(0.1, 0.1, 0.05, x * 1.1, 0.76, 5.98, 0xffa42a);
    lamp.soft(0.14, 0.32, 0.04, x * 1.02, 0.95, -6.07, 0xff1c16);
    paint.tube([[x * 1.05, 2.5, 5.85], [x * 1.42, 2.45, 6.1], [x * 1.46, 2.1, 6.12]], 0.02, BLACK, 6, 8);
    paint.soft(0.2, 0.42, 0.1, x * 1.46, 1.92, 6.12, BLACK, 0, 0.03);
    paint.tube([[x * 0.1, 1.33, 6.1], [x * 0.55, 1.95, 6.0]], 0.012, 0x0a0b0c);
  }
  paint.soft(2.4, 0.2, 0.2, 0, 0.42, 6.02, 0x1a1c1f, 0, 0.05);
  paint.soft(2.4, 0.2, 0.16, 0, 0.42, -6.05, 0x1a1c1f, 0, 0.05);
  for (let y = 1.42; y < 2.3; y += 0.11) paint.box(1.7, 0.05, 0.03, 0, y, -6.08, 0x2c3035);
  paint.soft(2.0, 0.24, 6.6, 0, 3.17, -1.2, NAVY, 0, 0.08);
  const wide = '900 SIZE "Arial Narrow", "Helvetica Neue", Arial, sans-serif', serif = '500 SIZE Georgia, "Times New Roman", serif';
  for (const x of [-1, 1] as const) {
    const turn = x * PI / 2, side = x * 1.262, way = -x;
    // Read from outside, forward is to the left on the street side and to the right on the kerb side.
    const say = (text: string, ink: string, font: string, w: number, h: number, y: number, along: number, u = side) =>
      coach.decals.push({ text, ink, font, w, h, at: [u, y, way * along], turn });
    say('EVERY GREAT', '#f4f4ee', wide, 1.4, 0.2, 2.59, -2.95);
    say('ADVENTURE', '#f2c400', wide, 1.8, 0.29, 2.59, -1.25);
    say('STARTS', '#f4f4ee', wide, 0.85, 0.2, 2.59, 0.15);
    say('SOMEWHERE', '#f2c400', wide, 1.95, 0.29, 2.59, 1.65);
    coach.decals.push({ text: 'UC San Diego', ink: '#16294a', font: serif, w: 2.1, h: 0.36, at: [x * 1.281, 0.84, 0.75], turn });
    coach.decals.push({ text: 'ZERO-EMISSION BUS', ink: '#16294a', font: wide, w: 1.15, h: 0.1, at: [x * 1.281, 1.18, 2.0], turn, spacing: 0.06 });
  }
  coach.decals.push({ text: 'Triton Transit', ink: '#f2c400', font: wide, w: 1.4, h: 0.2, at: [0, 2.58, -6.08], turn: PI });
  return { ...press(coach), seats, driver: { x: 0.62, y: floor + 0.22, z: 4.62, yaw: 0 }, half: { x: 1.3, z: 6.1 } };
}

/** An axle with both wheels, turning about its middle. */
export function busAxle(): THREE.BufferGeometry {
  const { paint } = new Coach();
  for (const side of [-1, 1]) {
    const at = (g: THREE.BufferGeometry, x: number) => g.rotateZ(PI / 2).translate(side * x, 0, 0);
    paint.add(at(new THREE.CylinderGeometry(WHEEL, WHEEL, 0.29, 28), 1.1), 0x141516);
    paint.add(at(new THREE.CylinderGeometry(0.29, 0.29, 0.3, 20), 1.103), 0xa9adb0);
    paint.add(at(new THREE.CylinderGeometry(0.1, 0.12, 0.32, 12), 1.11), 0x5a5d60);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * PI * 2;
      paint.add(at(new THREE.CylinderGeometry(0.035, 0.035, 0.32, 8), 1.1).translate(0, Math.cos(a) * 0.2, Math.sin(a) * 0.2), 0x35383b);
    }
  }
  return paint.build()!;
}
