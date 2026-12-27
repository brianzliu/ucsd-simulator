import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeSurfaceProcedural } from '../../../engine/proceduralSurface';
import type { DistrictMaterials, PlanPoint } from '../facadeKit';
import { sampleElevation } from '../../terrain';
import { Build, type Ring } from '../health/kit';
import { umbrella } from '../health/landscape';
import type { DistrictLandscape } from '../index';
import { plantExpansion } from './homes';
import { along, canopy, rail, tones } from './kit';
import { compact } from './compact';
import { boxLamp } from './parts';
import { AREAS, PLANTERS, SAPLINGS, theatreBeds, type Ground } from './planting';

const LIFT: Record<Ground, number> = { tile: 0.12, aggregate: 0.12, concrete: 0.16, asphalt: 0.2, gravel: 0.16, lawn: 0.19, turf: 0.2, mulch: 0.1, bed: 0.22, litter: 0.1 };

/** Ground sheet that follows the terrain. Every long edge is halved, so neighbouring triangles share points. */
function sheet(ring: Ring, lift: number, step = 2): THREE.BufferGeometry {
  const out: number[] = [];
  const split = (a: PlanPoint, b: PlanPoint, c: PlanPoint, depth: number): void => {
    const sides = [[a, b, c], [b, c, a], [c, a, b]] as const, lengths = sides.map(([p, q]) => Math.hypot(p[0] - q[0], p[1] - q[1]));
    const long = Math.max(...lengths), [p, q, r] = sides[lengths.indexOf(long)];
    if (long <= step || depth > 14) { for (const [x, z] of [a, b, c]) out.push(x, sampleElevation(x, z) + lift, z); return; }
    const m: PlanPoint = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    split(p, m, r, depth + 1); split(m, q, r, depth + 1);
  };
  for (const tri of THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, -z)), [])) {
    const [a, b, c] = tri.map((i) => ring[i]);
    if ((b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0) split(a, b, c, 0); else split(a, c, b, 0);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function theatreLandscape(_textures: unknown, materials: DistrictMaterials): DistrictLandscape {
  const { b, batch } = Build.site('theatre_landscape', materials), t = tones(b);
  const lawn = makeSurfaceProcedural(new THREE.MeshStandardMaterial({ color: 0x6f8f4c, roughness: 1 }), 'lawn');
  const bark = makeSurfaceProcedural(new THREE.MeshStandardMaterial({ color: 0x7d5d47, roughness: 1 }), 'mulch');
  const surface: Record<Ground, THREE.Material> = {
    tile: t.tilePale, concrete: t.blockPale, lawn, turf: t.turf, gravel: t.gravel, bed: bark, mulch: bark, aggregate: t.aggregate, asphalt: t.asphalt,
    litter: makeSurfaceProcedural(new THREE.MeshStandardMaterial({ color: 0x94705a, roughness: 1 }), 'mulch'),
  };
  const sheets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  for (const { kind, ring } of AREAS) {
    const material = surface[kind];
    sheets.set(material, [...sheets.get(material) ?? [], sheet(ring, LIFT[kind], kind === 'tile' || kind === 'bed' ? 1.1 : kind === 'litter' ? 3 : 2)]);
  }
  for (const { x, y, z, kind, spread } of theatreBeds()) if (kind === 'boulder') b.cylinder(t.boulder, x, z, y - 0.3, y + 0.55 * spread, 0.75 * spread, 0.35 * spread, 6);
  for (const [material, list] of sheets) batch.add(new THREE.Mesh(mergeGeometries(list), material));
  eighthCourts(b);
  market(b);
  theatrePlaza(b);
  grove(b);
  theatreFurniture(b);
  plantExpansion(b);
  b.done();
  const group = batch.finish();
  compact(group);
  return { group, colliders: b.colliders };
}

/** Basketball court, garage stair pavilions, bamboo garden and tea house. */
function eighthCourts(b: Build) {
  const p = b.p, t = tones(b), g = b.ground(-508, 876) + 0.2;
  const pad = (mat: THREE.Material, x0: number, x1: number, z0: number, z1: number, up: number) => b.box(mat, (x0 + x1) / 2, (z0 + z1) / 2, g - 0.35, g + up, x1 - x0, z1 - z0);
  pad(t.navy, -519, -497, 869, 884, 0);
  for (const s of [-1, 1]) {
    const end = -508 + s * 11, x0 = Math.min(end, end - s * 5.8), x1 = Math.max(end, end - s * 5.8);
    pad(t.courtOrange, x0, x1, 874.1, 878.9, 0.012);
    pad(t.line, end - s * 5.8 - 0.04, end - s * 5.8 + 0.04, 874.1, 878.9, 0.02);
    for (let i = 0; i < 14; i++) {
      const at = (k: number): PlanPoint => { const a = -Math.PI / 2 + Math.PI * k / 14; return [end - s * (1.6 + Math.cos(a) * 6.6), 876.5 + Math.sin(a) * 6.6]; };
      const [q, r] = [at(i), at(i + 1)];
      b.bar(t.line, [q[0], g + 0.012, q[1]], [r[0], g + 0.012, r[1]], 0.06, 0.02);
    }
    b.mass(p.charcoal, end + s * 1.4, 876.5, g - 0.2, g + 3.4, 0.2, 0.2);
    b.bar(p.charcoal, [end + s * 1.4, g + 3.3, 876.5], [end - s * 0.6, g + 3.4, 876.5], 0.14);
    b.box(p.white, end - s * 0.7, 876.5, g + 2.9, g + 4, 0.06, 1.8);
    b.cylinder(p.red, end - s * 1.05, 876.5, g + 3.03, g + 3.07, 0.24, 0.24, 12);
  }
  for (const [x0, x1, z0, z1] of [[-519, -497, 869, 869.06], [-519, -497, 883.94, 884], [-519, -518.94, 869, 884], [-497.06, -497, 869, 884], [-508.03, -507.97, 869, 884]] as const) pad(t.line, x0, x1, z0, z1, 0.022);
  for (let i = 0; i < 3; i++) b.mass(p.concretePale, -503, 887.2 + i * 0.8, g - 0.4, g + 0.4 + i * 0.4, 9, 0.8, 0, true);

  // Stair pavilions over the garage: one bay each, with a solid core.
  for (const [x, z, w, d, top] of [[-481.5, 887.5, 9, 6.4, 18.1], [-491.8, 889.4, 4, 4, 17.4], [-526, 895, 16, 6, 16.6], [-465.4, 994, 10, 8.6, 19.2]] as const) {
    const y = 13.6;
    b.mass(t.blockPale, x - w / 2 + 0.3, z, y - 6, top - 0.35, 0.5, d - 0.4);
    b.mass(p.concretePale, x, z, y - 0.3, y + 0.12, w, d, 0, true);
    b.mass(t.blockPale, x - w * 0.22, z, y, top - 0.4, w * 0.3, d * 0.6);
    b.box(t.darkRoof, x, z, top - 0.35, top, w + 0.8, d + 0.8);
    for (const sz of [-1, 1]) b.mass(p.concretePale, x + w / 2 - 0.4, z + sz * (d / 2 - 0.4), y - 0.4, top - 0.3, 0.3, 0.3);
  }
  // Fitness trellis beside the turf.
  canopy(b, p.dark, [[-486.6, 881.6], [-476, 879], [-474.6, 883], [-485.4, 885.6]], 17.6, 0.2, [[-486, 882], [-476.4, 879.6]]);

  // Bamboo garden: lit ramp, gravel court benches, and bamboo in tall planters.
  b.bar(p.concretePale, [-506.4, 13.62, 948.6], [-506.4, 13.72, 943], 1.8, 0.2);
  for (const [x, z, w, d] of [[-532, 939, 1, 18], [-520, 932, 1, 11], [-478.6, 939, 1, 16]] as const) b.mass(t.timber, x, z, b.ground(x, z) - 0.2, b.ground(x, z) + 0.5, w, d, 0, true);
  for (const [x, z] of [[-503, 948], [-498, 933], [-497, 950]] as const) b.cylinder(t.boulder, x, z, 13.4, 14.1, 0.8, 0.4, 7);

  // Tea house in the ramble: a small slatted timber room under a lifted roof.
  const [hx, hz] = [-420.6, 925.6], hy = b.ground(hx, hz);
  b.mass(t.tileWarm, hx, hz, hy - 1, hy + 0.35, 6, 4.8, 0.3, true);
  along([[hx - 2, hz - 1.4], [hx + 2, hz - 1.4], [hx + 2, hz + 1.2]], 0.16, (x, z, yaw) => b.box(t.timber, x, z, hy + 0.35, hy + 3, 0.09, 0.09, yaw));
  b.collide(hx, hz - 1.4, hy, hy + 3, 4, 0.2);
  b.collide(hx + 2, hz, hy, hy + 3, 0.2, 2.6);
  b.sheet(t.timber, [[hx - 2.8, hz - 2.2], [hx + 2.8, hz - 2.2], [hx + 2.8, hz + 2], [hx - 2.8, hz + 2]], 0.22, (x) => hy + 3.3 + (x > hx ? 0.4 : 0));
  // Ramble footbridges.
  for (const [x, z, yaw, w] of [[-431.5, 919, -0.5, 10], [-436, 944.6, 0.35, 11]] as const) {
    const y = Math.max(b.ground(x - w / 2, z), b.ground(x + w / 2, z), b.ground(x, z)) + 0.16;
    b.mass(p.concretePale, x, z, y - 0.3, y, w, 2.4, yaw, true);
  }
  // Kiosk at the Ridge Walk corner.
  b.mass(t.blockPale, -361, 924.6, 15.6, 18.4, 7, 9, 0.35);
  b.box(t.darkRoof, -361, 924.6, 18.4, 18.7, 9, 13, 0.35);
}

/** Market plaza: stage, planters with bench edges, café tables. */
function market(b: Build) {
  const p = b.p, t = tones(b), stage: Ring = [[-431, 1000], [-424, 992.8], [-418, 991.4], [-418, 997.6], [-421, 1000]], y = b.ground(-424, 996);
  b.prism(t.tileWarm, p.concretePale, stage, y - 0.5, y + 0.45);
  b.collide(-423.6, 996.4, y - 0.5, y + 0.45, 9, 6, 0, true);
  for (const [x, z, w, d] of PLANTERS) {
    const g = b.ground(x, z);
    b.mass(p.concretePale, x, z, g - 0.6, g + 0.5, w, d);
    b.box(t.timber, x, z + d / 2 + 0.24, g + 0.4, g + 0.5, w * 0.8, 0.5);
    b.box(t.mulch, x, z, g + 0.5, g + 0.54, w - 0.3, d - 0.3);
  }
  for (const [x, z] of [[-440, 1004.4], [-436.6, 998.6], [-427.4, 1012], [-421, 1015.4], [-410.6, 991], [-396, 914], [-389, 911.4], [-399.6, 917.6], [-501, 978.6], [-495.6, 981.4], [-490.6, 978.4]] as const) umbrella(b, x, z, p.white);
  // Wide steps between Ridge Walk and the social terrace, with rails.
  rail(b, p.rail, b.run([-376, 906.6], [-364, 906]), Math.max(b.ground(-376, 906.6), b.ground(-364, 906)), 0);
}

/** Playhouse plaza between the theatres: café tables, the Wagner Walk boards and the district signs. */
function theatrePlaza(b: Build) {
  const p = b.p, t = tones(b);
  for (const [x, z] of [[-305.2, 1067.4], [-301.8, 1064.8], [-298.4, 1062.8], [-303, 1062.2], [-307, 1064.6], [-299.6, 1059.4]] as const) {
    const g = b.ground(x, z) + 0.12;
    b.cylinder(p.steel, x, z, g + 0.7, g + 0.75, 0.42); b.cylinder(p.steel, x, z, g, g + 0.7, 0.04);
    b.collide(x, z, g, g + 0.8, 0.8, 0.8);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + x, sx = x + Math.cos(a) * 0.85, sz = z + Math.sin(a) * 0.85;
      b.box(t.timberDark, sx, sz, g + 0.42, g + 0.47, 0.42, 0.42, -a);
      b.box(t.timberDark, x + Math.cos(a) * 1.05, z + Math.sin(a) * 1.05, g + 0.55, g + 0.85, 0.05, 0.42, -a);
      for (const s of [-0.17, 0.17]) b.box(p.steel, sx + s, sz + s * 0.5, g, g + 0.44, 0.03, 0.03);
    }
  }
  umbrella(b, -296.8, 1059.6, p.copperDark);
  // Wagner Walk: a boardwalk strip ending in a lettered concrete sill.
  const walk = b.run([-312.4, 1060.4], [-306.2, 1056.2]);
  for (let i = 0; i < 26; i++) {
    const [x, z] = b.at(walk, walk.length / 2, -i * 0.42), g = b.ground(x, z) + 0.12;
    b.box(i ? t.tilePale : t.blockPale, x, z, g - 0.1, g + 0.05, walk.length, i ? 0.4 : 0.5, walk.yaw);
  }
  sign(b, -372.6, 1057, 0.95, ['THE JOAN & IRWIN JACOBS', 'THEATRE DISTRICT'], 'UC SAN DIEGO THEATRE & DANCE  |  LA JOLLA PLAYHOUSE', 6.4);
  sign(b, -262, 966.4, Math.PI, ['THEATRE DISTRICT'], 'UC SAN DIEGO THEATRE & DANCE  |  LA JOLLA PLAYHOUSE', 4.6);
  // Curved seat walls around the lawn and the palm garden.
  const arc = (cx: number, cz: number, r: number, a0: number, a1: number, n: number): PlanPoint[] => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; });
  for (const line of [[[-370.4, 1091.5], [-369, 1088], [-366, 1085], [-361, 1082.4], [-355.5, 1081.2]] as PlanPoint[], arc(-232.4, 1077, 7.4, -1.2, 1.4, 7)]) {
    along(line, 2.2, (x, z, yaw, _i, length) => { const g = b.ground(x, z); b.mass(p.concretePale, x, z, g - 0.5, g + 0.5, length + 0.15, 0.45, yaw, true); });
  }
  for (const [x, z] of [[-235.4, 1075.4], [-232.4, 1078.8]] as const) { const g = b.ground(x, z); b.cylinder(t.boulder, x, z, g - 0.2, g + 0.6, 0.9, 0.75, 10); b.collide(x, z, g, g + 0.6, 1.4, 1.4); }
}

/** District sign: a dark brown wall with a lime band. */
function sign(b: Build, x: number, z: number, yaw: number, title: readonly string[], line: string, width: number) {
  const t = tones(b), g = b.ground(x, z), s = Math.sin(yaw), c = Math.cos(yaw), high = 0.55 + title.length * 0.55;
  b.mass(b.p.concrete, x, z, g - 0.6, g + 0.3, width + 0.4, 0.8, yaw);
  b.mass(t.maroon, x, z, g + 0.3, g + 0.3 + high, width, 0.4, yaw);
  b.box(t.signLime, x, z, g + 0.3, g + 0.75, width + 0.04, 0.44, yaw);
  const put = (text: string, y: number, size: number, ink: string) => { for (const side of [1, -1]) b.label(text, x + s * 0.24 * side, g + y, z + c * 0.24 * side, yaw + (side < 0 ? Math.PI : 0), size, ink, '600 88px Arial, sans-serif'); };
  title.forEach((text, i) => put(text, 0.3 + high - 0.38 - i * 0.5, 0.42, '#c8d24a'));
  put(line, 0.53, width > 5 ? 0.2 : 0.14, '#3a201c');
}

/** Gregory Peck Park: the marker post, low lights and split-log seats among the eucalyptus. */
function grove(b: Build) {
  const p = b.p, t = tones(b), [x, z] = [-339, 1046], g = b.ground(x, z);
  b.mass(p.stone, x, z, g - 0.4, g + 1.15, 0.36, 0.36, 0.6);
  b.box(p.frame, x, z, g + 1.15, g + 1.75, 0.62, 0.1, 0.6);
  for (const side of [0, Math.PI]) {
    b.label('GREGORY PECK', x + Math.sin(0.6 + side) * 0.06, g + 1.53, z + Math.cos(0.6 + side) * 0.06, 0.6 + side, 0.14, '#2c3335');
    b.label('PARK', x + Math.sin(0.6 + side) * 0.06, g + 1.34, z + Math.cos(0.6 + side) * 0.06, 0.6 + side, 0.14, '#2c3335');
  }
  for (const [lx, lz] of [[-352, 1012.6], [-345, 1019.6], [-337.4, 1027], [-330, 1034], [-322, 1041.6]] as const) { const y = b.ground(lx, lz); b.cylinder(p.concretePale, lx, lz, y - 0.1, y + 0.22, 0.2, 0.2, 10); b.cylinder(p.dark, lx, lz, y + 0.22, y + 0.6, 0.19, 0.15, 10); }
  for (const [lx, lz, yaw] of [[-347, 1034.6, 0.3], [-350.6, 1044.8, 1.1], [-331, 1054.8, -0.4]] as const) { const y = b.ground(lx, lz); b.mass(t.timberDark, lx, lz, y - 0.1, y + 0.45, 2.2, 0.45, yaw, true); }
}

/** Lamps, seats, wayfinding and the terrace furniture between the theatres. */
function theatreFurniture(b: Build) {
  const p = b.p, t = tones(b);
  for (const [x, z, yaw, heads] of [
    [-371.4, 1042.6, 2.8, 1], [-353.6, 1052.6, 0.5, 2], [-333, 1062, 0.4, 1], [-358.4, 1070, 1.6, 1], [-342.4, 1084.8, -0.5, 1], [-321.4, 1081.8, -2.6, 1], [-338.4, 1036, 0.4, 1],
    [-252.2, 1050.6, 2.4, 2], [-271, 1046.2, 2.9, 1], [-241, 998.6, 0.7, 1], [-226.8, 1006.8, 1.6, 1], [-283.4, 1048.6, -2, 2], [-297.6, 1050.8, 0.8, 1],
  ] as const) boxLamp(b, t.steelBlack, t.downlight, x, z, yaw, heads);
  // Split granite blocks beside the dance building's walk.
  for (const [x, z, yaw] of [[-228.4, 995.4, 0.7], [-226.2, 991.6, 0.2], [-231.6, 993.8, 1.2], [-227.6, 999.6, -0.3], [-229.8, 1005.6, 0.5], [-233, 1003, 1]] as const) { const g = b.ground(x, z); b.mass(t.boulder, x, z, g - 0.2, g + 0.46, 1.5, 0.65, yaw, true); }
  // Stakes and ties of the young gums.
  for (const [x, z] of SAPLINGS) {
    const g = b.ground(x, z);
    for (const s of [-0.38, 0.38]) b.cylinder(t.timber, x + s, z + s * 0.2, g - 0.2, g + 1.75, 0.035, 0.035, 6);
    for (const y of [0.8, 1.45]) b.box(t.mainGreen, x, z, g + y, g + y + 0.03, 0.78, 0.03, -0.2);
  }
  // Benches by the plaza and along the walk.
  for (const [x, z, yaw] of [[-343.4, 1052.2, 0.46], [-362.8, 1047.4, 0.4], [-317.4, 1058.8, 1.9], [-353.4, 1062, -1.5]] as const) {
    const g = b.ground(x, z) + 0.1, c = Math.cos(yaw), s = Math.sin(yaw);
    for (const k of [-0.21, -0.07, 0.07, 0.21]) b.box(t.timber, x + s * k, z + c * k, g + 0.41, g + 0.46, 2, 0.11, yaw);
    for (const k of [-0.75, 0.75]) b.box(t.steelBlack, x + c * k, z - s * k, g - 0.2, g + 0.41, 0.07, 0.42, yaw);
    b.collide(x, z, g - 0.1, g + 0.46, 2, 0.5, yaw, true);
  }
  wayfinding(b, -321.6, 1067.6, -2.5);
  screen(b, -312.4, 1068.6, -2.6);
  // Weiss patio: three seat steps, two umbrellas and litter bins.
  const g = b.ground(-356.6, 1094);
  for (let i = 0; i < 3; i++) b.mass(p.concretePale, -358.1 + i * 0.95, 1095 + i * 0.2, g - 0.6, g + 1.05 - i * 0.33, 0.95, 5.4, -0.2, true);
  umbrella(b, -353.8, 1099.6, t.mainGreen); umbrella(b, -352.2, 1103, t.mainGreen);
  for (const [x, z] of [[-350.3, 1096.4], [-349.9, 1097.3], [-303.8, 1050.4]] as const) { const y = b.ground(x, z); b.cylinder(t.whiteWarm, x, z, y, y + 0.95, 0.3, 0.32, 12); b.cylinder(p.dark, x, z, y + 0.95, y + 1, 0.2, 0.2, 10); b.collide(x, z, y, y + 1, 0.6, 0.6); }
  // Café terrace behind the Jacobs Center.
  for (const [x, z] of [[-255.4, 1101.6], [-252.4, 1105.8]] as const) umbrella(b, x, z, t.dance);
}

/** Lime guide post with arrows to the houses. */
function wayfinding(b: Build, x: number, z: number, yaw: number) {
  const t = tones(b), g = b.ground(x, z), s = Math.sin(yaw), c = Math.cos(yaw);
  b.mass(t.maroon, x, z, g - 0.4, g + 2.5, 0.95, 0.24, yaw);
  b.box(t.signLime, x, z, g + 2.1, g + 2.55, 0.99, 0.28, yaw);
  for (const side of [1, -1]) ['WEISS THEATRE', 'WEISS FORUM', 'POTIKER THEATRE', 'SHANK THEATRE', 'DANCE BUILDING', 'BOX OFFICE'].forEach((text, i) =>
    b.label(text, x + s * 0.13 * side, g + 1.86 - i * 0.2, z + c * 0.13 * side, yaw + (side < 0 ? Math.PI : 0), 0.1, '#e9e6d6', '600 88px Arial, sans-serif'));
}

/** Free-standing poster screen, showing plain colour shapes in place of show art. */
function screen(b: Build, x: number, z: number, yaw: number) {
  const t = tones(b), g = b.ground(x, z), s = Math.sin(yaw), c = Math.cos(yaw);
  b.mass(t.steelBlack, x, z, g - 0.3, g + 2.3, 1.15, 0.3, yaw);
  const put = (mat: THREE.Material, u: number, y0: number, y1: number, w: number, out: number) => { for (const side of [1, -1]) b.box(mat, x + c * u + s * out * side, z - s * u + c * out * side, g + y0, g + y1, w, 0.02, yaw); };
  put(t.wovenShade, 0, 0.55, 2.15, 0.95, 0.155); put(t.crimson, -0.2, 0.7, 1.7, 0.3, 0.168); put(t.navy, 0.16, 0.7, 1.35, 0.34, 0.168); put(t.gold, 0.05, 1.8, 2, 0.6, 0.168);
}
