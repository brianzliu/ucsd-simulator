import * as THREE from 'three';
import type { FacadeContext, FacadeResult } from '../facadeKit';
import { boardMarked, MuirSite, type Range } from './kit';

/** Paved deck around the building, and the floor of the three sunken courts below it. */
const DECK = 13.03;
const COURT = 8.84;

const palette = (site: MuirSite) => ({
  ...site.pal,
  wood: boardMarked(site.materials, 0x8a4a30, { board: 0.11, tone: 0.5, line: 0.35, stain: 0.3 }),
  beam: site.materials.plain(0x84472e, 0.9),
  beige: site.materials.plain(0xc9ba9c, 0.92),
  cream: site.materials.plain(0xe2dccb, 0.88),
  steel: site.materials.plain(0xb4b2ab, 0.55, 0.3),
});
type Palette = ReturnType<typeof palette>;

/** Tall rust-stained box with three beige roof monitors, each glazed on one end. */
function woodBox(site: MuirSite, p: Palette, x: Range, z: Range, y: Range, monitors: { x: Range; z: number[]; depth: number }) {
  site.box(p.wood, x, y, z);
  site.box(p.roof, [x[0] + 0.3, x[1] - 0.3], [y[1], y[1] + 0.05], [z[0] + 0.3, z[1] - 0.3]);
  site.block(x, y, z);
  for (const at of monitors.z) {
    const span: Range = [at - monitors.depth / 2, at + monitors.depth / 2];
    site.taper(p.beige, monitors.x, [y[1], 25.2], span, 0.35);
    const middle = (monitors.x[0] + monitors.x[1]) / 2;
    site.box(p.glass, [middle - 0.75, middle + 0.75], [y[1] + 0.5, y[1] + 1.75], [span[1] - 0.6, span[1] - 0.02]);
  }
}

/** Upper storeys: gallery at the west end, Erickson Hall over the south deck, studios to the east. */
function studios(site: MuirSite, p: Palette) {
  // Concrete transfer floor under the west gallery, carried on set-back ground-floor walls.
  site.box(p.board, [-301, -278], [15.3, 16.75], [363.4, 384.6]);
  site.box(p.roof, [-300.6, -292.2], [16.7, 16.78], [363.8, 384.2]);
  site.block([-301, -278], [15.3, 16.75], [363.4, 384.6]);
  site.stand(p.boardDark, [-291, -279.5], 15.3, [366, 382.2]);
  for (const z of [364.6, 383.4]) for (const x of [-299.6, -293, -285, -279.4]) site.stand(p.board, [x - 0.45, x + 0.45], 15.3, [z - 0.3, z + 0.3]);
  woodBox(site, p, [-292, -278], [362.5, 384.5], [16.7, 23], { x: [-288.2, -282.4], z: [367.2, 373.6, 380], depth: 2.7 });

  // Deck and foundation that bridge the lower level between the courts.
  site.stand(p.beige, [-277, -227.4], 12.2, [362.6, 384.4]);
  site.box(p.board, [-278, -223.6], [12.1, DECK], [361.4, 385.4]);
  site.block([-278, -223.6], [12.1, DECK], [361.4, 385.4], true);

  // Low roof slab, then the set-back rooms and columns that hold it above the deck.
  site.box(p.board, [-278, -224.5], [15.7, 16.65], [361.5, 383.4]);
  site.block([-278, -224.5], [15.7, 16.65], [361.5, 383.4]);
  site.mass(p.beige, [-275, -228.4], [DECK, 15.8], [366.2, 378]);
  for (let x = -274; x <= -229; x += 5.6) {
    site.mass(p.boardDark, [x - 0.3, x + 0.3], [DECK, 15.8], [382.4, 383]);
    site.mass(p.boardDark, [x - 0.3, x + 0.3], [DECK, 15.8], [362.2, 362.8]);
    for (const [side, at] of [['s', 378], ['n', 366.2]] as const) {
      site.face(side, at).box(p.glass, [x + 0.7, x + 2.7], [DECK + 0.05, 15.7], [0, 0.04]);
      site.face(side, at).box(p.dark, [x + 1.66, x + 1.74], [DECK, 15.7], [0, 0.09]);
    }
    site.box(p.board, [x - 0.35, x + 0.35], [15.4, 16.2], [380, 385.8]);
  }

  woodBox(site, p, [-270.5, -262], [365, 380.4], [16.6, 23], { x: [-268, -264.8], z: [367.4, 373, 378], depth: 2.5 });
  woodBox(site, p, [-240, -231], [365, 380.4], [16.6, 23], { x: [-237.4, -234.2], z: [367.4, 373, 378], depth: 2.5 });
  site.box(p.wood, [-262, -240], [16.6, 19.7], [365.2, 380.2]);
  site.box(p.roof, [-262, -240], [19.7, 19.76], [365.2, 380.2]);
  site.box(p.wood, [-258, -245.4], [19.7, 22], [367.4, 379]);
  site.box(p.roof, [-257.8, -245.6], [22, 22.05], [367.6, 378.8]);

  // Erickson Hall: a pale floating bar with ten slot windows, over a concrete edge beam.
  site.box(p.board, [-270.8, -232.3], [16.1, 16.65], [379.8, 386.2]);
  site.box(p.beige, [-270.6, -232.5], [16.65, 19.8], [380, 386]);
  site.box(p.roof, [-270.3, -232.8], [19.8, 19.85], [380.3, 385.7]);
  site.block([-270.6, -232.5], [16.1, 19.8], [380, 386]);
  const south = site.face('s', 386);
  south.repeat([-270.6, -232.5], 10, (u, width) => {
    south.box(p.glass, [u + width / 2 - 0.68, u + width / 2 - 0.12], [16.75, 19.5], [-0.05, 0.02]);
    south.box(p.joint, [u - width / 2 - 0.02, u - width / 2 + 0.02], [16.65, 19.8], [0, 0.012]);
  });
  south.sign('Erickson Hall', -254.4, 16.38, 0.2, 0.22);

  // Rust-stained timbers that tie the boxes together over the open bays.
  for (const z of [365.5, 372.7, 380]) for (const x of [[-278, -270.5], [-262, -240], [-231, -225]] as Range[]) {
    site.box(p.beam, x, [22, 23], [z - 0.17, z + 0.17]);
  }

  // East studios and the lower link to the auditorium stand on the sunken service court.
  site.stand(p.board, [-224.4, -211], 16.7, [363.2, 382.8]);
  site.box(p.board, [-225, -210.5], [16.1, 16.7], [362, 384]);
  woodBox(site, p, [-225, -210.5], [362, 384], [16.7, 23], { x: [-220.6, -215], z: [367, 373.4, 379.6], depth: 2.7 });
  site.stand(p.board, [-211, -195.8], 17.9, [362.6, 383]);
  site.box(p.beige, [-210.5, -196], [17.9, 20.4], [364, 380]);
  site.box(p.roof, [-210.3, -196.2], [20.4, 20.46], [364.2, 379.8]);
  const service = site.face('n', 362.6);
  for (const x of [-208, -204, -200]) service.box(p.frame, [x - 1, x + 1], [service.site.foot([x - 1, x + 1], [361.6, 362.4]) + 0.7, 11.2], [0, 0.05]);
}

/** The 2023 entrance: steel frame wrapped in metal mesh around a board-marked concrete box. */
function gallery(site: MuirSite, p: Palette) {
  const x: Range = [-308.6, -297.6], z: Range = [364.4, 385.6];
  site.stand(p.board, [-304.9, -297], 16.3, [367, 380.2]);
  const west = site.face('w', -304.9);
  west.box(p.dark, [370.6, 373.6], [11.7, 14.9], [0, 0.05]);
  for (const u of [370.7, 372.1, 373.5]) west.box(p.frame, [u - 0.06, u + 0.06], [11.7, 14.9], [0, 0.12]);
  west.box(p.glass, [370.8, 373.4], [11.85, 14.8], [0, 0.08]);
  const mesh = new THREE.MeshStandardMaterial({ color: 0xe0e1dc, roughness: 0.4, metalness: 0.5, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false });
  for (const at of x) site.box(mesh, [at - 0.02, at + 0.02], [15.5, 22.6], z);
  for (const at of z) site.box(mesh, x, [15.5, 22.6], [at - 0.02, at + 0.02]);
  site.box(p.steel, [x[0] - 0.25, x[1] + 0.25], [15.35, 15.52], [z[0] - 0.25, z[1] + 0.25]);
  const rim = (y: Range, depth: number) => {
    for (const at of x) site.box(p.steel, [at - depth, at + depth], y, [z[0] - depth, z[1] + depth]);
    for (const at of z) site.box(p.steel, [x[0] - depth, x[1] + depth], y, [at - depth, at + depth]);
  };
  rim([22.5, 22.72], 0.22); rim([18.9, 19.1], 0.09);
  const zs = [364.5, 369.8, 375, 380.3, 385.5], xs = [-308.5, -303, -297.7];
  for (const px of xs) for (const pz of zs) {
    if (px === -303 && pz !== zs[0] && pz !== zs[4]) continue;
    const ground = site.foot([px - 0.1, px + 0.1], [pz - 0.1, pz + 0.1]);
    site.box(p.steel, [px - 0.13, px + 0.13], [ground, 22.6], [pz - 0.13, pz + 0.13]);
    if (px !== -297.7) site.block([px - 0.13, px + 0.13], [ground, 15.4], [pz - 0.13, pz + 0.13]);
  }
  const name = 'MANDEVILLE ART GALLERY';
  site.face('s', z[1]).sign(name, -303, 15.9, 0.58, 0.3, '#d9d8d2');
  // Planted bank south of the entrance, held by a low concrete wall.
  site.mass(p.board, [-304, -293.5], [11, 12.35], [389.2, 389.55]);
}

/** Mandeville Auditorium: a pale band cantilevered over board-marked concrete and a deep entrance slot. */
function auditorium(site: MuirSite, p: Palette) {
  const x: Range = [-191, -143.6], z: Range = [354.8, 389.7], band: Range = [18.6, 23.3];
  const pale = site.materials.plain(0xc4baa9, 0.9);
  site.box(pale, x, band, z);
  site.box(p.roof, [x[0] + 0.3, x[1] - 0.3], [23.3, 23.5], [z[0] + 0.3, z[1] - 0.3]);
  site.box(p.roof, [x[0] + 0.3, x[1] - 0.3], [23.5, 23.75], [364, 380]);
  site.block(x, band, z);
  for (const [side, at] of [['n', z[0]], ['s', z[1]]] as const) {
    for (let u = x[1] - 3.65; u > x[0]; u -= 3.65) site.face(side, at).box(p.joint, [u - 0.02, u + 0.02], band, [0, 0.015]);
  }
  for (let u = z[0] + 3.8; u < z[1]; u += 3.8) site.face('e', x[1]).box(p.joint, [u - 0.02, u + 0.02], band, [0, 0.015]);

  // Ground floor walls sit about four metres under the band. The slot between them is the lobby entrance.
  const wall = 358.6;
  const slot: Range = [-150.9, -147.2];
  site.stand(p.board, [-190.6, slot[0]], 18.6, [wall, 386.4]);
  site.stand(p.board, [slot[1], -143.8], 18.6, [wall, 386.4]);
  site.stand(p.dark, slot, 18.6, [wall + 4.4, 386.4]);
  const lobby = site.face('n', wall + 4.4);
  lobby.box(p.glass, [slot[0] + 0.3, slot[1] - 0.3], [14.1, 16.7], [0, 0.05]);
  for (const u of [-150.6, -149.8, -149.05, -148.3, -147.5]) lobby.box(p.frame, [u - 0.05, u + 0.05], [14.1, 16.7], [0, 0.1]);
  const north = site.face('n', wall);
  north.sign(['Mandeville', 'Auditorium'], -153, 16.1, 0.5, 0.05, '#23211f', 'left');
  for (const u of [-168, -175]) north.box(p.frame, [u - 1.1, u + 1.1], [12.9, 15.6], [0, 0.05]);
  for (let u = -186; u > -190; u -= 3.6) north.box(p.joint, [u - 0.03, u + 0.03], [12.9, 18.6], [0, 0.015]);

  site.stand(p.board, [-195.8, -190.6], 22.2, [357.4, 388]);
  // Low wing at the east end, a storey above the service yard.
  site.stand(p.board, [-143.8, -131.6], 18.55, [wall, 383]);
  site.box(p.roof, [-143.6, -131.9], [18.55, 18.6], [wall + 0.3, 382.7]);
}

/** Retaining walls of the sunken courts: a deep concrete parapet beam over leaning plaster walls. */
function courts(site: MuirSite, p: Palette) {
  const edge = (side: 'n' | 's' | 'e' | 'w', at: number, u: Range, gap?: Range) => {
    // `side` is the direction the wall looks, into the court.
    const face = site.face(side, at);
    const lengthwise = side === 'n' || side === 's';
    const out = side === 's' || side === 'e' ? 1 : -1;
    const lay = (a: number, b: number): Range => [Math.min(at + out * a, at + out * b), Math.max(at + out * a, at + out * b)];
    const runs: Range[] = gap ? [[u[0], gap[0]], [gap[1], u[1]]] : [u];
    for (const run of runs) if (run[1] - run[0] > 0.1) {
      face.box(p.board, run, [12.05, 13.9], [-0.36, 0]);
      if (lengthwise) site.block(run, [12.05, 13.9], lay(-0.36, 0)); else site.block(lay(-0.36, 0), [12.05, 13.9], run);
    }
    face.box(p.board, u, [12.05, DECK], [-3, -0.3]);
    if (lengthwise) site.block(u, [12.05, DECK], lay(-3, 0), true); else site.block(lay(-3, 0), [12.05, DECK], u, true);
    const cross: [number, number][] = [[at - out * 0.4, 7.3], [at + out * 1.35, 7.3], [at + out * 0.05, 12.1], [at - out * 0.4, 12.1]];
    site.profile(p.beige, lengthwise ? 'e' : 's', u[0], cross, 0, u[1] - u[0]);
  };
  const floor = site.materials.masonry(0xc2b7a4);
  const lay = (x: Range, z: Range) => { site.box(floor, x, [8.3, COURT], z); site.block(x, [8.3, COURT], z, true); };

  // North court, which holds the print labs. Its stair drops along the west wall.
  const stair: Range = [-276.2, -273.6];
  lay([-276, -230], [339.4, 362]);
  edge('s', 339.3, [-276.2, -229.6], stair);
  edge('e', -276.2, [339.3, 361.5]);
  edge('w', -229.6, [339.3, 361.5]);
  site.steps(p.board, 'z', stair, [349.6, COURT], [341.6, DECK]);
  site.box(p.board, stair, [8.4, DECK], [338.6, 341.7]);
  site.block(stair, [8.4, DECK], [338.6, 341.7], true);
  site.box(p.board, [-273.6, -273.4], [8.4, 14], [339.3, 341.6]);
  site.block([-273.6, -273.4], [8.4, 14], [339.3, 341.6]);

  // Two smaller courts either side of the south deck.
  for (const [x0, x1] of [[-278, -262.6], [-242.4, -226.8]] as Range[]) {
    lay([x0, x1], [384.6, 405.6]);
    edge('e', x0, [385.6, 405.8]);
    edge('w', x1, [385.6, 405.8]);
    edge('n', 405.8, [x0, x1]);
  }
  // Parapets where the building itself looks down into the courts.
  for (const [x, z] of [[[-276.2, -229.6], 361.5], [[-278, -262.6], 385.4], [[-242.4, -226.8], 385.4]] as [Range, number][]) {
    site.mass(p.board, x, [12.05, 13.9], [z - 0.18, z + 0.18]);
  }
  // Edge of the east deck above the service court.
  edge('e', -220.8, [326, 361.8]);

  // Cream light monitors that rise through the terraces and serve the lower studios: 2.3 m square and about 2 m high on the
  // 2026 aerial. Their glazing is not on any photograph found; it is drawn on the shaded side, as on the roofs above.
  const monitors: [number, number][] = [
    ...[-281.4, -272.5, -264.8, -257.3, -249.7, -242, -234.5].map((x): [number, number] => [x, 333.9]),
    [-225.2, 332.8], [-225.4, 342], [-225.4, 349.7], [-281.4, 343], [-281.4, 350.4],
  ];
  for (const [x, z] of monitors) {
    site.mass(p.cream, [x - 1.13, x + 1.13], [12.4, 14.95], [z - 1.13, z + 1.13]);
    site.box(p.cream, [x - 1.2, x + 1.2], [14.95, 15.07], [z - 1.2, z + 1.2]);
    const north = site.face('n', z - 1.13);
    north.box(p.glass, [x - 0.92, x + 0.92], [13.55, 14.78], [0, 0.03]);
    for (const u of [x - 0.95, x, x + 0.95]) north.box(p.frame, [u - 0.03, u + 0.03], [13.5, 14.82], [0, 0.06]);
    for (const y of [13.5, 14.78]) north.box(p.frame, [x - 0.98, x + 0.98], [y, y + 0.06], [0, 0.06]);
  }
}

export function mandevilleCenter(context: FacadeContext): FacadeResult {
  const site = MuirSite.forBuilding(context);
  const p = palette(site);
  courts(site, p);
  studios(site, p);
  gallery(site, p);
  auditorium(site, p);
  return site.finish();
}

/** Print labs: a light shed with a white sawtooth roof on the floor of Mandeville's north court. */
export function printLabs(context: FacadeContext): FacadeResult {
  const site = MuirSite.forBuilding(context);
  const p = palette(site);
  const x: Range = [-259.8, -244.2], z: Range = [340.7, 354.4];
  const wall = site.materials.plain(0xc3bfb4, 0.8), white = site.materials.plain(0xe6e4dc, 0.7);
  site.stand(wall, x, 14.6, z);
  const bays = 4, pitch = (z[1] - z[0]) / bays;
  for (let i = 0; i < bays; i++) {
    const z0 = z[0] + pitch * i;
    site.profile(white, 'e', x[0], [[z0, 14.5], [z0 + pitch, 14.5], [z0 + pitch, 16.5], [z0 + pitch - 0.25, 16.5], [z0, 14.8]], -0.15, x[1] - x[0] + 0.15);
    site.box(p.glass, [x[0] + 0.5, x[1] - 0.5], [15, 16.2], [z0 + pitch - 0.1, z0 + pitch + 0.03]);
  }
  const west = site.face('w', x[0]), south = site.face('s', z[1]);
  west.box(p.frame, [351.6, 353.6], [COURT, 11.2], [0, 0.06]);
  for (const u of [343, 347]) west.box(p.glass, [u - 1.3, u + 1.3], [11, 13], [0, 0.05]);
  south.repeat(x, 3, (u) => south.box(p.glass, [u - 1.6, u + 1.6], [11, 13], [0, 0.05]));
  return site.finish();
}
