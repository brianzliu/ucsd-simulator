import * as THREE from 'three';
import type { FacadeBuilder, FacadeEdge, PlanPoint } from '../facadeKit';
import { edgesOf, orientRing } from '../facadeKit';
import { block, own, plant, solar } from './blocks';
import { groundAsl, offsetRing, rect, Site } from './kit';
import type { Opening, Vec3 } from './kit';

const paints = (site: Site) => ({
  terracotta: site.tone(0xd29a78), maroon: site.m.plain(0x6f3238, 0.7), teal: site.m.plain(0x6fb3bd, 0.55), cream: site.tone(0xe9dcc2),
  hip: site.pattern('seam', 0x8c9886, 0.6, 0.1), roof: site.tone(0x86705f), pale: site.tone(0xd6d0c4), glass: site.glazing(0x223238), awning: site.m.plain(0x1f8a8a, 0.75),
});

/** Birch Aquarium at Scripps: terracotta stucco, maroon copings, teal steelwork and sage hipped roofs. */
export const buildBirch: FacadeBuilder = (context) => {
  const { site, ring } = own(context), c = paints(site), G = 73.8, TOP = 79.6;
  const court = rect(-1213, 1723.6, -1200.4, 1733);
  const stepped = (edge: FacadeEdge) => edge.a[0] < -1229 && edge.b[0] < -1229 && Math.min(edge.a[1], edge.b[1]) > 1708 && Math.max(edge.a[1], edge.b[1]) < 1722;
  const tidepool = (edge: FacadeEdge) => edge.normal[0] < -0.9 && Math.abs(edge.a[0] + 1229.55) < 0.4 && edge.length > 15;
  site.walls(ring, TOP, c.terracotta, (edge) => {
    if (stepped(edge)) return [{ u0: 0.01, u1: edge.length - 0.01, y0: 66, y1: TOP - 0.05, fill: c.pale, door: true }];
    // The entrance hall fills this side of the court with its own glass wall.
    if (edge.normal[0] > 0.9 && Math.abs(edge.a[0] + 1209) < 0.3 && edge.length > 12) return [{ u0: 0.02, u1: edge.length - 0.02, y0: 66, y1: TOP - 0.02, fill: c.terracotta, door: true }];
    if (tidepool(edge)) return [0.27, 0.73].map((at): Opening => ({ u0: edge.length * at - 2.7, u1: edge.length * at + 2.7, y0: G + 0.05, y1: G + 4.4, cols: 5, rows: 2, frame: c.teal, door: true }));
    // Few real windows: galleries need darkness, so only the south and east office walls have them.
    if (edge.length > 9 && (edge.normal[1] > 0.9 || edge.normal[0] > 0.9) && edge.a[0] > -1240) return Array.from({ length: Math.floor(edge.length / 5) }, (_, i): Opening => ({
      u0: 1.7 + i * 5, u1: 3.5 + i * 5, y0: G + 1, y1: G + 2.9, cols: 2, rows: 2, frame: c.teal,
    }));
    return [];
  }, { depth: 0.24, glass: c.glass });
  // Round heads turn the terrace openings into arches.
  const terrace = edgesOf(ring).find(tidepool);
  if (terrace) for (const at of [0.27, 0.73]) {
    const p = (u: number, y: number): Vec3 => [terrace.a[0] + terrace.dir[0] * u + terrace.normal[0] * 0.01, y, terrace.a[1] + terrace.dir[1] * u + terrace.normal[1] * 0.01];
    const mid = terrace.length * at, r = 2.72, spring = G + 4.42 - r, loops: Vec3[][] = [];
    for (let i = 0; i < 12; i++) {
      const a0 = Math.PI * i / 12, a1 = Math.PI * (i + 1) / 12;
      loops.push([p(mid + r * Math.cos(a0), G + 4.45), p(mid + r * Math.cos(a0), spring + r * Math.sin(a0)), p(mid + r * Math.cos(a1), spring + r * Math.sin(a1)), p(mid + r * Math.cos(a1), G + 4.45)]);
    }
    site.faces(c.terracotta, loops);
  }
  // Roofs, tile copings and the open inner court.
  site.prism(c.roof, offsetRing(ring, -0.2), TOP - 0.45, TOP - 0.2, [court]);
  site.band(c.terracotta, ring, TOP - 0.05, TOP + 0.35, -0.3, 0.3);
  for (const edge of edgesOf(ring)) site.onEdge(stepped(edge) ? c.teal : c.maroon, edge, 0, edge.length, TOP + 0.35, TOP + 0.5, -0.34, 0.42);
  site.prism(site.tone(0xc9b49b), court, G - 0.4, TOP - 0.42);
  site.band(c.terracotta, court, TOP - 0.45, TOP + 0.3, -0.25, 0.25);
  site.trellis(site.m.plain(0x8a5a40, 0.85), c.maroon, -1213, 1723.6, -1200.4, 1725, TOP + 0.1, 'x', { pitch: 0.5 });

  // Entrance hall: glass wall in teal frames, inscribed frieze, hipped roof.
  const hall = rect(-1224.2, 1691.2, -1208.6, 1715.8), head = 82.6;
  site.walls(hall, head, c.terracotta, (edge) => edge.normal[0] > 0.9 ? [
    { u0: 6.6, u1: 18, y0: G + 0.04, y1: G + 5.6, cols: 9, rows: 5, frame: c.teal, door: true },
  ] : edge.normal[0] < -0.9 ? [{ u0: 3, u1: edge.length - 3, y0: TOP + 0.6, y1: TOP + 2.5, cols: 9, frame: c.teal }] : [], { depth: 0.35, glass: c.glass });
  site.band(c.maroon, hall, head - 0.12, head + 0.05, 0, 0.12);
  site.pitched(c.hip, -1216.55, 1703.5, 26, 16.8, Math.PI / 2, head, 3.4, true, c.cream);
  const [doorA, doorB] = [1697.8, 1709.2];
  site.box(c.cream, -1208.52, (doorA + doorB) / 2, G + 5.95, G + 7.25, 0.12, 12.4);
  site.text('STEPHEN BIRCH AQUARIUM-MUSEUM', -1208.44, G + 6.6, (doorA + doorB) / 2, Math.PI / 2, 0.66, '#b7a58a', '500 100px Palatino, Georgia, serif');
  for (const z of [1700.2, 1706.8]) { // Outer door leaves with square teal muntins.
    site.box(c.teal, -1208.48, z - 0.9, G, G + 5.5, 0.12, 0.14); site.box(c.teal, -1208.48, z + 0.9, G, G + 5.5, 0.12, 0.14);
    for (let y = G + 0.6; y < G + 5.4; y += 0.6) site.box(c.teal, -1208.48, z, y, y + 0.09, 0.1, 1.8);
  }
  // Upper sea terrace over the arches.
  site.rail([[-1229.4, TOP - 0.2, 1692], [-1229.4, TOP - 0.2, 1708.4]], c.teal, { height: 1.5, collide: false, rails: 4 });

  // Lower hipped pavilions along the court.
  const pavilion = rect(-1197, 1709.6, -1185.5, 1722.1);
  site.walls(pavilion, 79.9, c.terracotta, (edge) => edge.normal[0] > 0.9 || edge.normal[1] < -0.9
    ? [{ u0: 1.4, u1: edge.length - 1.4, y0: G + 0.6, y1: G + 3.2, cols: 5, frame: c.teal }] : [], { depth: 0.3, glass: c.glass });
  site.pitched(c.hip, -1191.2, 1715.9, 13.6, 13.4, Math.PI / 2, 79.9, 2.9, true, c.cream);
  site.pitched(c.hip, -1200.4, 1663.3, 7.6, 7.4, Math.PI / 2, TOP + 0.6, 1.9, true, c.cream);
  site.box(c.terracotta, -1200.4, 1663.3, TOP - 0.3, TOP + 0.6, 6.4, 6.4);
  site.box(c.terracotta, -1215.4, 1669.6, TOP - 0.3, TOP + 0.8, 4.4, 4.4);
  site.pitched(c.hip, -1215.4, 1669.6, 5.4, 5.2, 0, TOP + 0.8, 1.4, true, c.cream);
  // Open top of the kelp forest tank.
  const oval = (rx: number, rz: number) => Array.from({ length: 20 }, (_, i): PlanPoint => [-1226.8 + rx * Math.cos(i * Math.PI / 10), 1666 + rz * Math.sin(i * Math.PI / 10)]);
  site.prism(c.cream, orientRing(oval(5.8, 3.6)), TOP - 0.3, TOP + 0.7, [oval(5.2, 3)]);
  site.prism(site.m.plain(0x123f49, 0.1, 0.1), orientRing(oval(5.2, 3)), TOP - 0.2, TOP + 0.35);
  solar(site, -1237, 1671.2, -1215, 1684.4, TOP - 0.2); solar(site, -1240, 1722.6, -1223, 1732, TOP - 0.2);
  plant(site, TOP - 0.2, [[-1234, 1686, 4, 3, 1.3], [-1223, 1731, 3, 3, 1.4], [-1204, 1713, 2, 2, 0.8], [-1201, 1682, 2.4, 2, 1]]);
  return site.finish();
};

/** Education center joined to the aquarium's south side, and the low Shark Shores shelter. */
const annex = (top: number, white = false): FacadeBuilder => (context) => {
  const { site, ring, door } = own(context), c = paints(site);
  block(site, {
    ring, floors: [73.9], top, wall: c.terracotta, windows: 'punched', frame: c.teal, sill: 1, head: 2.8, pitch: 4.4, width: 2.2, cols: 2, shortest: 5, roof: white ? site.tone(0xe9e7df) : c.roof, coping: c.maroon,
    doors: [{ ...door, width: 2.2, height: 2.5, canopy: c.awning }],
  });
  return site.finish();
};
export const buildEducation = annex(79.2);
export const buildEducationLow = annex(77.3);
export const buildSharkShores = annex(76.6);
/** Service sheds north of the aquarium: white roofs in the aerial, walls inferred. */
export const buildAquariumService = annex(78.4, true);

/** Whale fountain, ticket kiosk, cafe umbrellas, drop-off island and banded paving in front of the aquarium. */
export function buildBirchPlaza(site: Site) {
  const c = paints(site), { m } = site, G = 73.8;
  const paving = site.pattern('panels', 0xcbbfad), brick = site.tone(0xa9705a), curb = site.tone(0xc7c0b2), bronze = m.plain(0x3f7068, 0.45, 0.35), water = m.plain(0x3b7a8a, 0.08, 0.2);
  site.drape(paving, orientRing([[-1208.6, 1693.9], [-1197, 1693.9], [-1183.5, 1690], [-1183.5, 1680.5], [-1160, 1680.5], [-1156, 1690], [-1160.5, 1697], [-1167.5, 1712], [-1171.5, 1733], [-1185, 1740], [-1185.2, 1722], [-1185.2, 1709.6], [-1208.6, 1709.6]]), 0.07);
  for (let x = -1206; x < -1160; x += 5.6) site.path(brick, x < -1186 ? [[x, 1694.2], [x, 1709.4]] : [[x, 1681], [x, x > -1171 ? 1710 : 1732]], 0.55, 0.1);
  for (let z = 1682.4; z < 1730; z += 5.6) site.path(brick, [[z > 1693.8 && z < 1709.6 ? -1208 : -1183.4, z], [z > 1712 ? -1172 : -1163, z]], 0.55, 0.1);
  // Drop-off circle with its planted island.
  const circle = (x: number, z: number, r: number, n = 36) => orientRing(Array.from({ length: n }, (_, i): PlanPoint => [x + r * Math.cos(i * 2 * Math.PI / n), z + r * Math.sin(i * 2 * Math.PI / n)]));
  site.drape(brick, circle(-1170.6, 1662, 18.4), 0.06);
  site.drape(site.ground('asphalt', 0x8b8982), circle(-1170.6, 1662, 17), 0.1);
  site.prism(curb, circle(-1171.3, 1662, 6.6), 72.3, 73.42);
  site.prism(site.ground('mulch', 0x6f6a3f), circle(-1171.3, 1662, 6.3), 72.3, 73.5);
  site.collide(-1171.3, 1662, 72.3, 73.42, 11.5, 11.5, 0, true);

  // Fountain: raised round basin with the bronze flukes standing in it.
  const [fx, fz] = [-1161.4, 1686.4], basin = groundAsl(fx, fz);
  site.prism(curb, circle(fx, fz, 4.3), basin - 0.5, basin + 0.5, [circle(fx, fz, 3.85)]);
  site.prism(water, circle(fx, fz, 3.85), basin - 0.4, basin + 0.34);
  site.collide(fx, fz, basin - 0.5, basin + 0.6, 7.2, 7.2, 0.4);
  site.solid(bronze, flukes(fx, basin + 0.3, fz, 0.6, 1));
  // Two grey whales breaching from the planting by the walk.
  const whale = m.plain(0x6d757a, 0.6);
  breach(site, whale, -1157.4, groundAsl(-1157.4, 1693.5) - 0.2, 1693.5, 2.6, 1); breach(site, whale, -1156.6, groundAsl(-1156.6, 1679.5) - 0.2, 1679.5, 3.6, 0.78);

  // Ticket kiosk with teal awnings, and the timber pergola behind it.
  site.box(c.terracotta, -1186.6, 1694.8, G - 0.8, G + 3.1, 3, 3, 0, true);
  site.box(c.glass, -1185.06, 1694.8, G + 1, G + 2.4, 0.06, 2); site.box(c.glass, -1186.6, 1693.26, G + 1, G + 2.4, 2, 0.06);
  site.pitched(c.hip, -1186.6, 1694.8, 4, 4, 0, G + 3.1, 1.2, true, c.cream);
  for (const [a, b] of [[[-1185, 1694.8], [-1183.4, 1694.8]], [[-1186.6, 1693.2], [-1186.6, 1691.5]], [[-1186.6, 1696.4], [-1186.6, 1698.6]]] as const)
    site.beam(c.awning, [a[0], G + 2.95, a[1]], [b[0], G + 2.4, b[1]], 3.2, 0.06);
  site.trellis(m.plain(0x8a5a40, 0.85), c.maroon, -1188.4, 1700.2, -1185, 1708.6, G + 2.9, 'z', { pitch: 0.35 });
  // Cafe umbrellas and tables.
  for (let i = 0; i < 11; i++) {
    const x = -1175 + (i % 3) * 2.5, z = 1699.4 + Math.floor(i / 3) * 2.5 + (i % 3 === 0 ? 1.2 : 0), g = groundAsl(x, z);
    site.column(curb, x, z, g, g + 2.5, 0.06); site.column(c.cream, x, z, g + 0.7, g + 0.75, 0.9);
    site.solid(m.plain(0xbfd4dd, 0.8), new THREE.ConeGeometry(1.35, 0.5, 8).translate(x, g + 2.55, z));
    site.collide(x, z, g, g + 0.76, 0.8, 0.8);
  }

  // Tide-pool terrace on the ocean side: rockwork pools, low wall and teal rail.
  const deckRing = orientRing([[-1230, 1692], [-1234, 1687.6], [-1241, 1686.6], [-1246, 1692], [-1248.2, 1700.5], [-1246.6, 1712], [-1242, 1719.4], [-1236, 1718], [-1230.2, 1709]]);
  const level = 73.4, base = Math.min(...deckRing.map(([x, z]) => groundAsl(x, z))) - 0.8;
  site.prism(curb, deckRing, base, level);
  site.deck(deckRing, base, level);
  site.rail([[-1230.6, level, 1691.6], [-1234.1, level, 1687.8], [-1240.9, level, 1686.8], [-1245.7, level, 1692.2], [-1247.8, level, 1700.5], [-1246.2, level, 1711.8], [-1241.9, level, 1719.1], [-1236.1, level, 1717.8], [-1230.4, level, 1709.2]], c.teal, { rails: 4 });
  const rock = site.tone(0xa89a82);
  for (const [x, z, r, h] of [[-1241.6, 1701, 2.1, 0.75], [-1241.8, 1705.6, 1.9, 0.9], [-1236.6, 1691.6, 2, 1.7], [-1236.2, 1711.8, 2.1, 1.2], [-1238, 1715.4, 1.8, 0.9]]) {
    const stone = new THREE.DodecahedronGeometry(1, 1), p = stone.attributes.position;
    for (let i = 0; i < p.count; i++) { // Same jitter for coincident corners keeps the rock closed.
      const k = 0.84 + 0.3 * Math.abs(Math.sin(p.getX(i) * 7.3 + p.getY(i) * 5.1 + p.getZ(i) * 9.7 + x));
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
    }
    stone.scale(r, h, r * 1.35).translate(x, level + 0.05, z).computeVertexNormals();
    site.solid(rock, stone); site.collide(x, z, level, level + h, r * 1.5, r * 2);
    site.solid(water, new THREE.CylinderGeometry(r * 0.72, r * 0.72, 0.05, 14).scale(1, 1, 1.3).translate(x, level + h * 0.62 + (h > 1 ? -0.4 : 0.02), z));
  }
}

/** Whale tail standing out of the water. */
function flukes(x: number, y: number, z: number, yaw: number, scale: number): THREE.BufferGeometry {
  const stem = new THREE.CylinderGeometry(0.22, 0.85, 2.5, 12, 6).toNonIndexed();
  stem.scale(1, 1, 0.55).translate(0, 1.25, 0);
  const outline = new THREE.Shape();
  outline.moveTo(0, 0);
  outline.bezierCurveTo(0.6, 0.1, 1.5, 0.35, 2.15, 1.15);
  outline.bezierCurveTo(1.4, 0.95, 0.6, 0.95, 0, 0.62);
  outline.bezierCurveTo(-0.6, 0.95, -1.4, 0.95, -2.15, 1.15);
  outline.bezierCurveTo(-1.5, 0.35, -0.6, 0.1, 0, 0);
  const tail = new THREE.ExtrudeGeometry(outline, { depth: 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 2, curveSegments: 10 });
  tail.rotateX(-0.5).translate(0, 2.3, -0.05);
  return join([stem, tail.index ? tail.toNonIndexed() : tail]).scale(scale, scale, scale).rotateY(yaw).translate(x, y, z);
}

/** Life-size grey whale breaching: arched body, long tapering head, pectoral flippers. */
function breach(site: Site, material: THREE.Material, x: number, y: number, z: number, yaw: number, scale: number) {
  const c = Math.cos(yaw) * scale, s = Math.sin(yaw) * scale;
  const at = (u: number, h: number, v = 0): Vec3 => [x + u * c + v * s, y + h * scale, z - u * s + v * c];
  site.loft(material, [[-0.9, -0.6, 0.85], [-0.75, 0.6, 1.02], [-0.45, 1.7, 1.05], [0, 2.8, 0.95], [0.55, 3.75, 0.74], [1.15, 4.5, 0.46], [1.6, 4.95, 0.2], [1.75, 5.08, 0.02]]
    .map(([u, h, r]) => ({ at: at(u, h), r: r * scale, flat: 0.88 })));
  for (const side of [-1, 1]) site.loft(material, [[0, 1.9, 0.8, 0.34], [0.25, 1.6, 1.5, 0.36], [0.3, 1, 2.1, 0.22], [0.2, 0.6, 2.35, 0.03]]
    .map(([u, h, v, r]) => ({ at: at(u, h, v * side), r: r * scale, flat: 0.3 })), 8);
}

function join(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const arrays = parts.map((part) => part.attributes[name].array as Float32Array), out = new Float32Array(arrays.reduce((sum, a) => sum + a.length, 0));
    let at = 0;
    for (const a of arrays) { out.set(a, at); at += a.length; }
    merged.setAttribute(name, new THREE.BufferAttribute(out, name === 'uv' ? 2 : 3));
  }
  return merged;
}
