/** Walls, glass, floors and ceilings. Every run of wall goes left to right for whoever stands in the hall and looks at it. */
import * as THREE from 'three';
import { GOLD_Y, LOW, SLAB, type Hall, type P, type Run } from './kit';
import { mural, notices, screen } from './pictures';

type Hole = readonly [u0: number, u1: number, y0: number, y1: number];

/** The three outer glass fronts, as drawn outside (terraces.ts and the survey mesh). `glass` is how far behind the wall face the pane stands. */
export const PLAZA = { a: [90.1, 161.3] as P, b: [90.1, 142.9] as P, glass: -0.18, windows: [[6.95, 10.65], [14.95, 17.85]], doors: [11.15, 14.55] } as const;
const NOOK = { a: [90.4, 136.55] as P, b: [97.07, 129.87] as P, glass: -0.184, sill: 1.07, head: 3.54 };
/** x at the left and right edge of each window in the diagonal wall. */
export const NOOK_WINDOWS = [[90.56, 91.53], [91.76, 92.73], [92.95, 93.92], [94.15, 95.11], [95.34, 96.31]] as const;
const NORTH = { a: [96.57, 129.38] as P, b: [101.5, 124.45] as P, glass: -0.21 };
/** Wall round the stair tower, which stands in the corner of the hall. */
export const TOWER: readonly P[] = [[89.9, 143.12], [92, 143], [93.65, 141.6], [94.15, 139.6], [93.65, 137.7], [92.6, 136.55], [91.5, 136.05], [90.3, 136.6]];

/** A wall with openings: its face is at d = 0 and it is `thick` deep. */
export function wall(run: Run, material: THREE.Material, y1 = SLAB, holes: readonly Hole[] = [], thick = 0.18, skirt = true): void {
  const { m } = run.hall;
  let from = 0;
  const pier = (u0: number, u1: number): void => { if (u1 - u0 < 0.01) return; run.box(material, u0, u1, 0, y1, -thick, 0, true); if (skirt) run.box(m.black, u0, u1, 0, 0.1, 0, 0.012); };
  for (const [u0, u1, low, high] of holes) {
    pier(from, u0);
    if (low > 0) { run.box(material, u0, u1, 0, low, -thick, 0); if (skirt) run.box(m.black, u0, u1, 0, 0.1, 0, 0.012); }
    if (high < y1) run.box(material, u0, u1, high, y1, -thick, 0);
    run.solid(u0, u1, 0, y1, -thick - 0.1, 0);
    from = u1;
  }
  pier(from, run.length);
}

const exit = (run: Run, u: number, y: number): void => { run.box(run.hall.m.white, u - 0.2, u + 0.2, y - 0.1, y + 0.1, 0.01, 0.05); run.sign('EXIT', u, y, 0.055, 0.17, '#3fd07c', null, 1.4); };

export function buildShell(h: Hall): void {
  const { room, m } = h, plaza = room.outlook(88.4, 1.7, 148.4), north = room.outlook(94.6, 1.8, 126.8);

  // ---- Floors ----
  const outline: P[] = [[89.8, 142.8], [92, 142.8], [93.4, 141.5], [93.9, 139.6], [93.4, 137.8], [92.5, 136.7], [90, 136.6], [96.9, 129.8], [96.3, 129.2], [101.2, 124.3], [101.6, 124.4], [107.3, 130], [110.6, 130], [110.6, 150.9], [118.5, 150.9], [118.5, 155], [109, 155], [109, 166.2], [98.2, 166.2], [98.2, 161.4], [89.8, 161.4]];
  room.sheet(m.grey, outline, 0);
  room.sheet(m.pale, [[90, 142.8], [98.9, 142.8], [98.9, 151.5], [90, 151.5]], 0.003);
  room.sheet(m.dark, [[91.2, 143], [97.3, 143], [97.3, 146.2], [92.7, 146.7]], 0.005);
  room.sheet(m.dark, [[97.3, 149.4], [97.3, 151.5], [90.05, 151.5], [90.05, 150.4]], 0.005);
  room.sheet(m.amber, [[90, 151.5], [104.2, 151.5], [102.9, 155], [99, 159.9], [90, 159.1]], 0.003);
  room.sheet(m.amber, [[104.5, 150.95], [118.4, 150.95], [118.4, 154.9], [105.3, 154.9]], 0.003);
  room.solid(88, 120, -0.6, 0, 113, 168, { walkableTop: true });

  // ---- The front to the plaza ----
  const front = h.run(PLAZA.a, PLAZA.b), [d0, d1] = PLAZA.doors;
  wall(front, m.white, SLAB, [[...PLAZA.windows[0], 0.33, 2.5], [d0, d1, 0, 2.5], [...PLAZA.windows[1], 0.33, 2.5]]);
  for (const [u0, u1] of PLAZA.windows) front.window(plaza, u0, u1, 0.33, 2.5, PLAZA.glass, 3, 4, m.palebars);
  front.window(plaza, d0, d1, 0, 2.5, PLAZA.glass, 2, 1, m.palebars);
  for (const middle of [d0 + 0.86, d0 + 2.54]) {
    for (const u of [middle - 0.75, middle, middle + 0.75]) front.box(m.palebars, u - 0.05, u + 0.05, 0, 2.24, PLAZA.glass, PLAZA.glass + 0.08);
    front.box(m.palebars, middle - 0.75, middle + 0.75, 2.18, 2.3, PLAZA.glass, PLAZA.glass + 0.08); front.box(m.palebars, middle - 0.75, middle + 0.75, 0, 0.14, PLAZA.glass, PLAZA.glass + 0.06);
    for (const s of [-0.12, 0.12]) front.box(m.palebars, middle + s - 0.012, middle + s + 0.012, 0.85, 1.35, PLAZA.glass + 0.1, PLAZA.glass + 0.13);
  }
  front.box(m.brown, 6.6, front.length, 2.52, LOW, 0, 0.03); front.box(m.frame, 6.6, front.length, 2.48, 2.53, 0, 0.05);
  exit(front, (d0 + d1) / 2, 2.72);
  front.box(m.ink, d0 - 0.1, d1 + 0.1, 0.003, 0.016, 0.1, 1.7);

  // ---- Round the stair tower: battens and a screen towards the tables, a painted wall towards the north doors ----
  TOWER.slice(1).forEach((b, i) => {
    const run = h.run(TOWER[i], b);
    wall(run, m.white, SLAB, [], 0.2);
    if (i === 0) run.battens(0.25, run.length - 0.02, 0.1, LOW);
  });
  // The picture bends round the sides that face the queues and the diagonal windows.
  const lengths = [2, 3, 4, 5, 6].map((i) => Math.hypot(TOWER[i + 1][0] - TOWER[i][0], TOWER[i + 1][1] - TOWER[i][1])), whole = lengths.reduce((a, b) => a + b);
  const paint = mural();
  let done = 0;
  lengths.forEach((l, i) => {
    const mesh = h.run(TOWER[i + 2], TOWER[i + 3]).board(paint, l / 2, 1.95, 0.012, l, 3.5), uv = mesh.geometry.getAttribute('uv');
    for (let k = 0; k < uv.count; k++) uv.setX(k, (done + uv.getX(k) * l) / whole);
    done += l;
  });
  const face = h.run(TOWER[1], TOWER[2]);
  face.box(m.ink, 0.12, 2, 1.32, 2.5, 0, 0.07); face.board(screen(), 1.06, 1.91, 0.075, 1.78, 1.08);

  // ---- The window wall on the diagonal, and the north doors ----
  const nook = h.run(NOOK.a, NOOK.b), at = (x: number): number => (x - NOOK.a[0]) * Math.SQRT2;
  wall(nook, m.white, SLAB, NOOK_WINDOWS.map(([x0, x1]) => [at(x0), at(x1), NOOK.sill, NOOK.head] as const));
  for (const [x0, x1] of NOOK_WINDOWS) nook.window(north, at(x0), at(x1), NOOK.sill, NOOK.head, NOOK.glass, 1, 1, m.bars);
  wall(h.run(NOOK.b, NORTH.a), m.white);
  const doors = h.run(NORTH.a, NORTH.b);
  wall(doors, m.white, SLAB, [[1.216, 5.87, 0, 3.68]]);
  doors.window(north, 1.216, 5.87, 0, 3.68, NORTH.glass, 4, 1, m.bars);
  for (const y of [2.4, 3.05]) doors.box(m.bars, 1.216, 5.87, y - 0.03, y + 0.03, NORTH.glass, NORTH.glass + 0.07);
  for (const s of [-0.14, 0.14]) doors.box(m.bars, 3.543 + s - 0.012, 3.543 + s + 0.012, 0.85, 1.35, NORTH.glass + 0.09, NORTH.glass + 0.12);
  exit(doors, 3.54, 3.82);
  doors.box(m.ink, 1.3, 5.8, 0.003, 0.016, 0.1, 1.8);

  // ---- South: letters, the way to the bookstore, and the passage to Price Center East ----
  const letters = h.run([98.4, 161.2], [90.1, 161.2]);
  wall(letters, m.white);
  for (const [u, pair] of [[2.1, 'UC'], [5.6, 'SD']] as const) {
    letters.battens(u - 1.05, u + 1.05, 0.1, GOLD_Y);
    [...pair].forEach((one, k) => letters.sign(one, u, 2.2 - k * 1.22, 0.1, 1.55, (u < 3) === (k === 0) ? '#4f9fe0' : '#f1bf5a', null, 1.5, 800));
  }
  for (const u of [2.1, 5.6]) letters.board(glowing(), u, 0.012, 1.1, 2.6, 2.2).rotateX(-Math.PI / 2);
  letters.sign('THANK YOU FOR CLEARING YOUR TABLE', 7.45, 1.62, 0.02, 0.09, '#4d5358');
  const east = h.run([100.6, 161.4], [100.6, 166]), end = h.run([100.6, 166], [98.4, 166]), west = h.run([98.4, 166], [98.4, 161.2]);
  wall(east, m.white); wall(west, m.white);
  wall(end, m.white, SLAB, [[0.2, 2, 0, 2.3]]);
  shutDoors(end, 1.1, 1.8, 2.3); end.sign('THE BOOKSTORE', 1.1, 2.52, 0.02, 0.24, '#1f3f63');
  room.box(m.ceiling, 98.4, 100.6, 2.85, 2.95, 161.2, 166);
  room.box(m.line, 99.44, 99.56, 2.835, 2.86, 161.8, 165.6);
  notices(east, 1.5, 1.55);

  const passage = [h.run([104.6, 151], [118.3, 151]), h.run([118.3, 154.8], [105.4, 154.8])] as const;
  for (const run of passage) {
    wall(run, m.gold, 2.95);
    // Slanting lines of light, set into the painted walls.
    for (let u = 2.2, i = 0; u < run.length - 1.5; u += 2.7, i++) { const y = i % 2 ? 0.62 : 1.95, [x0, z0] = run.at(u - 0.85, 0.02), [x1, z1] = run.at(u + 0.85, 0.02); room.bar(m.line, [x0, y, z0], [x1, y + (i % 4 === 1 ? 0.34 : 0), z1], 0.055, true, false); }
  }
  const last = h.run([118.3, 151], [118.3, 154.8]);
  wall(last, m.gold, 2.95, [[0.7, 3.1, 0, 2.3]]); shutDoors(last, 1.9, 2.4, 2.3); last.sign('PRICE CENTER EAST', 1.9, 2.58, 0.02, 0.28, '#2a2118');
  room.box(m.gold, 104.6, 118.4, 2.85, 2.95, 150.9, 154.9);
  for (let x = 106.2, i = 0; x < 117; x += 2.4, i++) room.bar(m.line, [x, 2.845, 152.4 + (i % 2) * 0.9], [x + 1.7, 2.845, 151.9 + (i % 2) * 1.5], 0.07, true, false);
  const over = h.run([104.6, 151], [105.4, 154.8]);
  over.box(m.gold, 0, over.length, 2.7, SLAB, -0.15, 0); over.sign('TO PRICE CENTER EAST', over.length / 2, 2.89, 0.02, 0.3, '#2a2118');

  // Between Starbucks and the first kitchen.
  const hungry = h.run([107.4, 130.3], [104.42, 132.78]);
  wall(hungry, m.white); hungry.battens(0.15, hungry.length - 0.15, 0.1, SLAB); hungry.box(m.ink, 0.45, hungry.length - 0.45, 1.75, 2.75, 0.055, 0.08); hungry.sign('HUNGRY?', hungry.length / 2, 2.25, 0.09, 0.72, '#f1bf5a', null, 1.5, 800);
  room.box(m.white, 98.3, 100.8, 2.85, SLAB, 161.2, 161.36);

  ceilings(h, outline);
}

/** Glass doors that stay shut, with light behind them. */
function shutDoors(run: Run, u: number, w: number, high: number): void {
  const { m } = run.hall;
  run.box(m.dusk, u - w / 2, u + w / 2, 0, high, -0.12, -0.1); run.box(m.glass, u - w / 2, u + w / 2, 0, high, -0.05, -0.04);
  for (const s of [-1, 0, 1]) run.box(m.frame, u + s * (w / 2 - 0.03) - 0.05, u + s * (w / 2 - 0.03) + 0.05, 0, high, -0.06, 0.02);
  for (const y of [0.06, 1.02, high - 0.05]) run.box(m.frame, u - w / 2, u + w / 2, y - 0.05, y + 0.05, -0.06, 0.015);
  for (const s of [-0.13, 0.13]) run.box(m.steel, u + s - 0.012, u + s + 0.012, 0.8, 1.3, 0.05, 0.08);
}


/** Blue light of the letters on the polished floor. */
function glowing(): THREE.MeshBasicMaterial {
  const page = document.createElement('canvas'); page.width = page.height = 64;
  const ink = page.getContext('2d')!, fade = ink.createRadialGradient(32, 6, 2, 32, 24, 34);
  fade.addColorStop(0, '#2c62b8'); fade.addColorStop(1, '#000000'); ink.fillStyle = fade; ink.fillRect(0, 0, 64, 64);
  return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(page), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.35 });
}

function ceilings(h: Hall, outline: readonly P[]): void {
  const { room, m } = h;
  room.sheet(m.slab, outline, SLAB, true);
  const plane = (material: THREE.Material, ring: readonly P[], y: number, holes: readonly (readonly P[])[] = []): void => {
    const path = (points: readonly P[]): THREE.Vector2[] => points.map(([x, z]) => new THREE.Vector2(x, z)), shape = new THREE.Shape(path(ring));
    for (const hole of holes) shape.holes.push(new THREE.Path(path(hole)));
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2), material);
    mesh.position.y = y; mesh.receiveShadow = true; room.group.add(mesh);
  };
  // White ceiling with slanted recesses lined with acoustic panels.
  const recesses: P[][] = [[[91, 143.6], [97.3, 143.5], [96.6, 146.1], [91.8, 146.6]], [[91.4, 147.7], [96.9, 147.2], [97.4, 150.6], [90.9, 150.2]]];
  plane(m.ceiling, [[90, 142.8], [98.55, 142.8], [98.55, 151.3], [90, 151.3]], LOW, recesses);
  recesses.forEach((ring) => {
    plane(m.stars, ring, LOW + 0.42);
    ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; room.wall(m.ceiling, a, b, LOW, LOW + 0.44, 0.03, false); });
  });
  // Deep beams: the edge of the white ceiling, and across the hall in front of the gold one.
  room.box(m.white, 98.1, 98.6, 2.74, SLAB, 142.8, 151.5); room.box(m.white, 93, 98.6, 2.74, SLAB, 142.6, 143.05); room.box(m.white, 90, 105.2, 2.74, SLAB, 151.25, 151.75);
  plane(m.gold, [[90, 151.7], [104.7, 151.7], [105.5, 155], [100.6, 161.4], [90, 161.3]], GOLD_Y);
  room.box(m.white, 90, 99.6, 2.8, GOLD_Y + 0.02, 156.2, 156.6);
  for (const [x, z, l] of [[92, 153.4, 4.2], [92.8, 154, 4.2], [98.6, 153.2, 3.6], [99.2, 153.8, 3.6], [91.6, 158.3, 4], [92.4, 158.9, 4]] as const) room.box(m.line, x, x + l, GOLD_Y - 0.03, GOLD_Y + 0.01, z, z + 0.09);

  // The bare slab over the queues: ducts, sprinkler main, conduit and black spots.
  room.bar(m.duct, [103.4, 3.55, 131.6], [103.4, 3.55, 151.2], 0.5, false, false);
  for (let z = 133; z < 151; z += 1.5) room.bar(m.steel, [103.4, 3.55, z - 0.03], [103.4, 3.55, z + 0.03], 0.53, false, false);
  for (const z of [136, 143.4]) { room.bar(m.duct, [94.6, 3.62, z - 2], [103.4, 3.62, z], 0.3, false, false); }
  for (let i = 0; i < 6; i++) room.bar(i % 3 === 1 ? m.steel : m.ink, [98.85 + i * 0.075, 3.72 - (i % 2) * 0.05, 129.4 - i * 0.05], [98.85 + i * 0.075, 3.72 - (i % 2) * 0.05, 151.2], 0.035, false, false);
  room.bar(m.red, [100.6, 3.66, 127], [100.6, 3.66, 151.2], 0.07, false, false);
  for (let z = 129; z < 151; z += 3.1) { room.bar(m.red, [98.7, 3.66, z], [104.3, 3.66, z], 0.035, false, false); for (const x of [99.6, 102]) room.round(m.steel, x, 3.56, z, 0.05, 0.1, false, false); }
  for (let z = 131; z < 151; z += 2.2) for (const x of [99.9, 101.7]) { room.round(m.ink, x, 3.02, z, 0.15, 0.26, false, false); room.round(m.lamp, x, 3.012, z, 0.115, 0.012, false, false); room.bar(m.ink, [x, 3.28, z], [x, SLAB, z], 0.02, false, false); }
  for (const x of [99.9, 101.7]) room.box(m.ink, x - 0.02, x + 0.02, 3.42, 3.46, 129.5, 151.2);
  // Felt fins over the tall tables by the diagonal windows.
  for (let i = 0; i < 9; i++) { const off = (i - 4) * 0.36; room.block(FINS[i % 4](m), 95.4 + off, 3.12, 134.6 - off, Math.PI / 4, 0.05, 0.42, 2.7 - Math.abs(i - 4) * 0.2, false, false); }

  for (const z of [134.4, 140, 145.5, 151.5]) {
    room.box(m.brown, 97.9, 98.75, 0.1, SLAB, z - 0.43, z + 0.43, true); room.box(m.black, 97.93, 98.72, 0, 0.1, z - 0.4, z + 0.4);
    room.ground(98.32, 0, z, 1, 1);
  }
}
const FINS = [(m: Hall['m']) => m.gold, (m: Hall['m']) => m.stars, (m: Hall['m']) => m.leather, (m: Hall['m']) => m.stars] as const;
