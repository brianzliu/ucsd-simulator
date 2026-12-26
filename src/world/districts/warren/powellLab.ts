import * as THREE from 'three';
import { edgesOf, type FacadeBuilder, type FacadeEdge, type PlanPoint } from '../facadeKit';
import { Site, lettering } from './kit';

const HALL: PlanPoint[] = [[242.9, 35], [259.3, 34.9], [259.6, 73], [243.2, 73.2]];
const ANNEX: PlanPoint[] = [[259.3, 41.5], [263, 41.4], [263.2, 66.7], [259.5, 66.7]];
const TOP = 18.8;
const FRIEZE = 15.9;

/** Bruce Nauman, Vices and Virtues (1988), clockwise from the north wall as photographed. */
const PAIRS = [
  ['FORTITUDE', 'ANGER', '#8ff0d2', '#ff7a35'],
  ['JUSTICE', 'AVARICE', '#ffb53c', '#ff5a28'],
  ['TEMPERANCE', 'GLUTTONY', '#7fb4ff', '#e9f0ff'],
  ['PRUDENCE', 'PRIDE', '#d9e4ff', '#ff8fb0'],
  ['CHARITY', 'SLOTH', '#ff9fc4', '#e8ecff'],
  ['HOPE', 'ENVY', '#ff4a3a', '#8fe08a'],
  ['FAITH', 'LUST', '#ffa6c9', '#d6dcff'],
] as const;

export const powellLab: FacadeBuilder = (c) => {
  const s = new Site(c);
  const { b, m } = s;
  const board = m.masonry(0xc9c6bf);
  const boardLine = m.masonry(0x9f9c95);
  const steel = m.plain(0xa2443a, 0.55, 0.15);
  const glass = m.glass(0x2b2628, 0xffb27a);
  const backing = m.plain(0x2e2627, 0.6, 0.2);
  const roof = m.masonry(0xdedbd3);

  const hall = s.ring(HALL);
  const annex = s.ring(ANNEX);
  const foot = Math.min(s.foot(hall), s.foot(annex));
  b.prism([roof, glass], hall, foot, TOP - 0.3);
  b.prism([roof, board], annex, foot, 5.2);
  s.walls(hall, foot, TOP);
  s.walls(annex, foot, 5.2);

  const sides: Record<'n' | 'e' | 's' | 'w', FacadeEdge> = {
    n: s.face(hall, 251, 35), e: s.face(hall, 259.5, 54), s: s.face(hall, 251, 73), w: s.face(hall, 243, 54),
  };
  const boards = (e: FacadeEdge, u0: number, u1: number, y0 = foot) => {
    b.onEdge(board, e, u0, u1, y0, FRIEZE, 0, 0.3);
    for (let y = Math.max(0.8, y0 + 0.4); y < FRIEZE; y += 0.75) b.onEdge(boardLine, e, u0, u1, y, y + 0.05, 0.3, 0.012);
  };
  const glazing = (e: FacadeEdge, u0: number, u1: number) => {
    for (let i = 0; i <= 4; i++) { const u = u0 + (u1 - u0) * i / 4; b.onEdge(steel, e, u - 0.05, u + 0.05, 0, FRIEZE, 0, 0.16); }
    for (let i = 0; i <= 12; i++) b.onEdge(steel, e, u0, u1, i * FRIEZE / 12 - 0.04, i * FRIEZE / 12 + 0.04, 0, 0.15);
    b.onEdge(board, e, u0, u1, foot, 0.25, 0, 0.25);
  };
  // North: concrete panel with the laboratory name between two bronze-glass corner strips.
  glazing(sides.n, 0, 3.6);
  glazing(sides.n, sides.n.length - 3.6, sides.n.length);
  boards(sides.n, 3.6, sides.n.length - 3.6);
  ['Charles Lee Powell', 'Structural Systems', 'Laboratory'].forEach((line, i) =>
    s.sign(line, sides.n, sides.n.length / 2, 6.9 - i * 0.62, 0.72, '#3c3936', 0.33));
  // Long sides: a glazed bay at the north end, then concrete bays between red steel columns.
  for (const e of [sides.w, sides.e]) {
    const bay = e.length / 5;
    const north = e.a[1] < e.b[1] ? 0 : 4;
    for (let i = 0; i < 5; i++) i === north ? glazing(e, i * bay, (i + 1) * bay) : boards(e, i * bay, (i + 1) * bay);
    for (let i = 0; i <= 5; i++) b.onEdge(steel, e, i * bay - 0.17, i * bay + 0.17, foot, TOP, 0.05, 0.4);
  }
  // South: the open high-bay door.
  boards(sides.s, 0, 4.2);
  boards(sides.s, sides.s.length - 4.2, sides.s.length);
  boards(sides.s, 4.2, sides.s.length - 4.2, 9.6);
  b.onEdge(backing, sides.s, 4.2, sides.s.length - 4.2, 0, 9.6, 0, 0.08);
  for (const e of [sides.n, sides.s]) for (const u of [0, 4, e.length - 4, e.length]) b.onEdge(steel, e, u - 0.17, u + 0.17, foot, TOP, 0.05, 0.4);
  for (const e of edgesOf(hall)) {
    s.solid(steel, e, TOP - 0.55, TOP + 0.1, 0, e.length, 0.5);
    s.solid(steel, e, FRIEZE - 0.12, FRIEZE + 0.12, 0, e.length, 0.36);
    b.onEdge(backing, e, 0, e.length, FRIEZE, TOP - 0.5, 0, 0.2);
    const n = Math.round(e.length / 2);
    for (let i = 1; i < n; i++) b.onEdge(steel, e, e.length * i / n - 0.03, e.length * i / n + 0.03, FRIEZE, TOP - 0.5, 0.2, 0.05);
  }
  for (const e of edgesOf(annex)) s.solid(board, e, 4.9, 5.6, 0, e.length, 0.15);

  // Roof: rows of photovoltaics and vents from the orthophoto.
  const solar = m.plain(0x22304a, 0.25, 0.6);
  for (const z of [48.8, 50.7, 52.6, 54.5, 57.4, 59.3, 61.2, 63]) s.box(solar, 250.9, z, TOP + 0.2, TOP + 0.3, 8, 1.4);
  for (const z of [44, 66.4]) s.box(board, 251.6, z, TOP - 0.3, TOP + 1.1, 2, 2);

  // Neon: each word is a tube outline; the pairs share a panel of the frieze.
  const spots: [FacadeEdge, number][] = [
    [sides.n, 0.5], [sides.e, 0.27], [sides.e, 0.73], [sides.s, 0.5], [sides.w, 0.8], [sides.w, 0.5], [sides.w, 0.2],
  ];
  const tubes = PAIRS.map(([virtue, vice, cool, warm], i) => {
    const [e, north] = spots[i];
    const u = (e.a[1] < e.b[1] || Math.abs(e.normal[1]) > 0.5 ? north : 1 - north) * e.length;
    return [[virtue, cool, 0.42], [vice, warm, 0.36]].map(([word, color, out]) => {
      const mesh = neon(word as string, color as string);
      if (!mesh) return undefined;
      mesh.position.set(e.a[0] + e.dir[0] * u + e.normal[0] * (out as number), (FRIEZE + TOP - 0.45) / 2,
        e.a[1] + e.dir[1] * u + e.normal[1] * (out as number));
      mesh.rotation.y = e.yaw;
      s.b.add(mesh);
      return mesh.material as THREE.MeshBasicMaterial;
    });
  });
  // Virtues step clockwise, vices anticlockwise a little faster; now and then all fourteen light together.
  const glow = (material: THREE.MeshBasicMaterial | undefined, on: boolean) => { if (material) material.opacity = on ? 1 : 0.07; };
  const flash = (t: number) => {
    const all = t % 40 > 34;
    const virtue = Math.floor(t / 1.6) % 7;
    const vice = 6 - Math.floor(t / 1.3) % 7;
    tubes.forEach(([a, z], i) => { glow(a, all || i === virtue); glow(z, all || i === vice); });
  };
  flash(0);
  return { ...s.done(), animatedCallbacks: [flash] };
};

function neon(word: string, color: string) {
  const mesh = lettering(word, 2.45, color, '500 104px Arial, sans-serif', 5);
  if (!mesh) return undefined;
  const { map } = mesh.material as THREE.MeshStandardMaterial;
  mesh.material.dispose();
  return new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
}
