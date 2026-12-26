import { edgesOf, type FacadeBuilder, type PlanPoint } from '../facadeKit';
import { Site } from './kit';

interface Hall {
  stucco: number;
  frame: number;
  /** World points of the rooftop pergolas seen in the orthophoto. */
  pergolas?: PlanPoint[];
}

/** Warren's residences share one system: stepped 45° stucco blocks, small paired windows, stacked balconies. */
const residence = ({ stucco, frame, pergolas = [] }: Hall): FacadeBuilder => (c) => {
  const s = new Site(c);
  const { b, m } = s;
  const wall = m.masonry(stucco);
  const cap = m.masonry(0xddd9cf);
  const trim = m.plain(frame, 0.6);
  const glass = m.glass(0x35444a);
  const [ring] = c.rings;
  const top = c.spec.height;
  const floors = c.spec.stories;
  const storey = top / floors;
  const foot = s.foot(ring);
  b.prism([cap, wall], ring, foot, top);
  s.walls(ring, foot, top);

  for (const e of edgesOf(ring)) {
    s.solid(wall, e, top - 0.05, top + 0.75, 0, e.length, 0.1);
    if (e.length < 2.6) continue;
    const balcony = e.length > 5.6;
    // Balcony at one end of a long wall, windows on the rest.
    const left = e.index % 2 === 0;
    const run = balcony ? [left ? 3.6 : 0, left ? e.length : e.length - 3.6] : [0, e.length];
    const n = Math.max(1, Math.floor((run[1] - run[0]) / 3));
    for (let f = 0; f < floors; f++) {
      const y = f * storey;
      for (let i = 0; i < n; i++) {
        const u = run[0] + (run[1] - run[0]) * (i + 0.5) / n;
        const half = e.length > 4 ? 0.75 : 0.5;
        b.onEdge(trim, e, u - half - 0.09, u + half + 0.09, y + 0.9, y + 2.4, 0, 0.05);
        for (const k of [-1, 1]) b.onEdge(glass, e, u + (k * half) / 2 - half / 2 + 0.04, u + (k * half) / 2 + half / 2 - 0.04, y + 0.98, y + 2.32, 0.04, 0.03);
        b.onEdge(wall, e, u - half - 0.2, u + half + 0.2, y + 2.4, y + 2.56, 0, 0.3);
      }
      if (!balcony) continue;
      const [u0, u1] = left ? [0.35, 3.45] : [e.length - 3.45, e.length - 0.35];
      b.onEdge(trim, e, u0 + 0.35, u1 - 0.35, y + 0.05, y + 2.35, 0, 0.05);
      b.onEdge(glass, e, u0 + 0.43, u1 - 0.43, y + 0.1, y + 2.27, 0.04, 0.03);
      if (!f) continue;
      b.onEdge(wall, e, u0, u1, y - 0.2, y, 0, 1.45);
      b.onEdge(wall, e, u0, u1, y, y + 1, 1.3, 0.15);
      for (const u of [u0, u1 - 0.15]) b.onEdge(wall, e, u, u + 0.15, y, y + 1, 0, 1.4);
    }
    if (balcony) b.onEdge(wall, e, left ? 0.35 : e.length - 3.45, left ? 3.45 : e.length - 0.35, top - 0.2, top, 0, 1.45);
  }
  // Painted steel pergolas over the corner terraces.
  for (const [x, z] of pergolas) {
    const r = Math.SQRT1_2;
    const p = (u: number, v: number): [number, number] => [x + (u - v) * r, z + (u + v) * r];
    for (const u of [-2, 2]) for (const v of [-1.7, 1.7]) { const [px, pz] = p(u, v); s.box(trim, px, pz, top, top + 2.9, 0.2, 0.2, Math.PI / 4); }
    for (const v of [-1.7, 1.7]) { const [px, pz] = p(0, v); s.box(trim, px, pz, top + 2.6, top + 2.85, 5.4, 0.16, -Math.PI / 4); }
    for (let u = -2.4; u <= 2.5; u += 0.6) { const [px, pz] = p(u, 0); s.box(trim, px, pz, top + 2.85, top + 3.02, 0.1, 4.8, -Math.PI / 4); }
  }
  // Rooftop vents.
  const mid = ring.reduce(([x, z], p) => [x + p[0] / ring.length, z + p[1] / ring.length], [0, 0]);
  for (const k of [-6, 0, 6]) b.box(cap, mid[0] + k * 0.6, top + 0.5, mid[1] - k, 1.1, 1, 1.1, Math.PI / 4);
  return s.done();
};

const apartment = residence({ stucco: 0xf4ead6, frame: 0x3a3733 });
const hall = (pergolas: PlanPoint[]) => residence({ stucco: 0xf5e6d6, frame: 0x7c2b2e, pergolas });

export const residences: Record<string, FacadeBuilder> = {
  osm_brennan_hall_31816254: apartment,
  osm_black_hall_31818990: apartment,
  osm_goldberg_hall_31839247: apartment,
  osm_douglas_hall_31818467: apartment,
  osm_bldg_31817292: apartment,
  osm_bates_hall_31817939: hall([[502.5, -314.5], [502.5, -307], [523.5, -310.5]]),
  osm_brown_hall_31817687: hall([[486, -262], [488, -254], [509.5, -259.5], [508, -241]]),
  osm_stewart_hall_31817117: hall([[470.5, -320], [482, -337], [488.5, -331], [478, -363.5]]),
  osm_frankfurter_hall_31819503: hall([[446, -391], [442.5, -363.5], [437, -360], [452.5, -347.5]]),
  osm_harlan_hall_31819997: hall([[470.5, -395.5], [497, -394], [513, -386.5]]),
};
