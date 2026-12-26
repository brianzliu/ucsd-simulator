import { edgesOf, type FacadeBuilder, type PlanPoint } from '../facadeKit';
import { Site } from './kit';

/** Volumes traced on the orthophoto. No close photograph found: bays are a plain continuation of the campus laboratory type. */
const LAB: PlanPoint[] = [[210.2, 162.3], [270, 152.8], [274, 178.6], [214.4, 188.4]];
const ATRIUM: PlanPoint[] = [[270.3, 155], [277, 154], [277.6, 176], [276.6, 179], [273.8, 180.8], [270.6, 181.6]];
const EAST: PlanPoint[] = [[251, 127.2], [265.6, 126], [268.8, 145.2], [259.8, 146.5], [260.3, 153.6], [255, 154.5]];
const WEST: PlanPoint[] = [[206.2, 134.8], [216.3, 133.6], [220.4, 159.4], [209.4, 154.2]];
const LINK: PlanPoint[] = [[218, 144.6], [252.9, 139.6], [255.2, 154], [220.4, 159.2]];

export const serf: FacadeBuilder = (c) => {
  const s = new Site(c);
  const { b, m } = s;
  const concrete = m.masonry(0xe6e0d2);
  const frame = m.plain(0x4d5356, 0.5, 0.35);
  const glass = m.glass(0x4b6469);
  const roof = m.masonry(0xdcd8cd);
  const metal = m.plain(0x9da2a3, 0.5, 0.4);
  const top = 13.6;
  const rows = [[1, 3], [5, 7], [9.2, 11.2]] as const;
  for (const [world, height] of [[LAB, top], [EAST, top], [WEST, top], [LINK, 12.6]] as const) {
    const ring = s.ring(world);
    const foot = s.foot(ring);
    b.prism([roof, glass], ring, foot, height - 0.3);
    s.walls(ring, foot, height);
    for (const e of edgesOf(ring)) s.windowWall(e, { y0: foot, y1: height + 0.5, rows, wall: concrete, frame, bay: 6.4, pier: 0.9, lites: 4, end: 1.6 });
  }
  const atrium = s.ring(ATRIUM);
  const foot = s.foot(atrium);
  b.prism([roof, glass], atrium, foot, top - 1);
  s.walls(atrium, foot, top);
  for (const e of edgesOf(atrium)) s.curtain(e, foot, top - 0.8, [0.2, 4.2, 8.4, top - 1], 1.5, concrete, frame, 0.4);
  // Exposed laboratory plant between two long metal roofs.
  for (const [ax, az, bx, bz] of [[211.6, 170.2, 271.5, 160.4], [213, 180.2, 272.8, 170.8]]) {
    s.bar(metal, [ax, top + 3.4, az], [bx, top + 3.4, bz], 3.6, 0.22);
    for (let i = 0; i <= 8; i++) { const t = i / 8; s.bar(frame, [ax + (bx - ax) * t, top - 0.4, az + (bz - az) * t], [ax + (bx - ax) * t, top + 3.4, az + (bz - az) * t], 0.18); }
  }
  for (const [x, z, w, d] of [[224, 174.6, 8, 4.4], [231.5, 173.4, 5, 4.4], [238.5, 172, 5, 4.4], [257, 168.6, 3.6, 5.4], [266, 166, 7, 3]]) s.box(metal, x, z, top - 0.3, top + 2.5, w, d, 0.155);
  for (const x of [226, 240, 262]) s.box(concrete, x, 176.5 - (x - 226) * 0.16, top, top + 4.6, 1.1, 1.1, 0.155);
  return s.done();
};
