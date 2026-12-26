import { orientRing, type DistrictMaterials, type PlanPoint } from '../facadeKit';
import { groundAsl, Site, type Vec3 } from '../sio/kit';
import { box4, planter, random, sampleLine, shrub, up, type Ring } from './kit';

/** Slim plastered bench on two blocks. */
function bench(s: Site, m: Parameters<Site['box']>[0], x: number, z: number, length: number, yaw: number) {
  const g = groundAsl(x, z), c = Math.cos(yaw), k = Math.sin(yaw);
  s.box(m, x, z, g + 0.36, g + 0.48, length, 0.55, yaw, true);
  for (const u of [-length * 0.36, length * 0.36]) s.box(m, x + u * c, z - u * k, g - 0.2, g + 0.36, 0.35, 0.42, yaw);
}

/** Bamboo screen: leaning culms with small leaf blades. */
function bamboo(s: Site, culm: Parameters<Site['box']>[0], leaf: Parameters<Site['box']>[0], line: Ring, width: number, count: number, seed: number) {
  const r = random(seed), blades: Vec3[][] = [];
  for (let i = 0; i < count; i++) {
    const [px, pz] = sampleLine(line, r()), x = px + (r() - 0.5) * width, z = pz + (r() - 0.5) * 1.2, g = groundAsl(x, z), h = 4.6 + r() * 3.4;
    const lx = (r() - 0.5) * 1.3, lz = (r() - 0.5) * 1.3;
    s.beam(culm, [x, g - 0.1, z], [x + lx, g + h, z + lz], 0.05, 0.05);
    for (let k = 0; k < 15; k++) {
      const t = 0.32 + 0.68 * r(), a = r() * Math.PI * 2, reach = 0.45 + r() * 0.6, y = g + h * t, bx = x + lx * t, bz = z + lz * t, w = 0.13 + r() * 0.1;
      const tip: Vec3 = [bx + Math.cos(a) * reach, y - 0.1 - r() * 0.35, bz + Math.sin(a) * reach], ox = -Math.sin(a) * w, oz = Math.cos(a) * w, mx = (bx + tip[0]) / 2, mz = (bz + tip[2]) / 2;
      blades.push([[bx, y, bz], [mx + ox, y + 0.12, mz + oz], tip], [[bx, y, bz], tip, [mx - ox, y + 0.12, mz - oz]], [[bx, y, bz], tip, [mx + ox, y + 0.12, mz + oz]], [[bx, y, bz], [mx - ox, y + 0.12, mz - oz], tip]);
    }
  }
  s.faces(leaf, blades);
}

export function ercGrounds(m: DistrictMaterials) {
  const s = Site.ground('erc_grounds', m);
  const plaster = s.tone(0xd9cbb0), steel = m.plain(0xa9b0b4, 0.45, 0.45), paving = s.pattern('paving', 0xcabfa9), band = m.plain(0x8f90a0, 0.85);
  const lawn = s.ground('lawn', 0x4c7a30), mulch = s.ground('mulch', 0x6d543d), leaf = m.plain(0x6d8a35, 1), green = m.plain(0x56713c, 1), culm = m.plain(0x9aa04a, 0.8);

  // The green, between the residence halls' walk and the Earth halls.
  s.drape(lawn, orientRing([[-528.4, -538.6], [-516, -537.4], [-504.6, -534], [-497, -531.4], [-499.4, -516], [-506.4, -493.5], [-510.8, -481.6], [-518, -482.8], [-528.6, -483.4]]), 0.075, 1.5);
  s.drape(lawn, orientRing([[-528.6, -431.8], [-517, -434], [-508.4, -435], [-504.4, -424.6], [-497.2, -395], [-528.6, -394.8]]), 0.075, 1.5);
  s.drape(lawn, orientRing([[-528.6, -480.4], [-514.6, -479.6], [-512.4, -474], [-513.6, -457.4], [-508, -443.6], [-512, -438.4], [-528.6, -434.8]]), 0.075, 1.5);

  // Planted courts between the residence halls.
  for (const z of [-535.4, -497.4, -459.4, -421.2]) {
    planter(s, plaster, mulch, box4(-556, z - 4, -540.5, z + 4), 0.32);
    const r = random(Math.round(-z) + 7);
    for (let i = 0; i < 26; i++) { const x = -555 + r() * 13.6, pz = z - 3.2 + r() * 6.4, g = groundAsl(x, pz), h = 0.5 + r() * 0.7; shrub(s, green, x, g + 0.15, pz, 0.35 + r() * 0.35, h, x * 9 + pz * 31); }
  }

  // Bamboo courts east of the Earth halls.
  bamboo(s, culm, leaf, [[-474.6, -517], [-476, -505], [-477, -490], [-476.4, -472]], 3, 120, 11);
  bamboo(s, culm, leaf, [[-476.6, -447], [-476, -430], [-474.6, -409]], 3, 95, 23);

  // Promenade: beds along the street bars, seat walls along the sunny side.
  for (const [x, z0, z1] of [[-417, -500, -484], [-417, -434, -414], [-414, -396, -376]] as const) {
    s.drape(paving, box4(x + 2.7, z0 - 1, x + 11.6, z1 + 1), 0.05, 1.5);
    for (let z = z0; z < z1 - 3; z += 5.2) {
      const bed = box4(x + 2.9, z, x + 5.1, z + 3.6);
      planter(s, plaster, mulch, bed, 0.45);
      const cx = x + 4, cz = z + 1.8, g = groundAsl(cx, cz);
      const r = random(Math.round(z * -13) + 5);
      for (let i = 0; i < 7; i++) { const px = cx + (r() - 0.5) * 1.3, pz = cz + (r() - 0.5) * 2.5; shrub(s, green, px, g + 0.32, pz, 0.35 + r() * 0.15, 0.4 + r() * 0.35, px * 17 + pz * 41); }
      if (![-490, -422, -385].some((door) => Math.abs(door - z - 1.8) < 2.6)) bench(s, plaster, x + 9.6, z + 1.8, 2.6, Math.PI / 2);
    }
  }

  // Lawn below the laundry terrace. The court beside it is in sportsCourts.ts.
  s.drape(lawn, box4(-407.6, -473, -400, -461), 0.075, 1.5); s.drape(lawn, box4(-407.6, -457.6, -400, -445), 0.075, 1.5);
  for (const z of [-467, -451.4]) s.box(plaster, -412.8, z, up(11.6), up(12.55), 0.5, 13, 0, true);

  // Footbridge over Scholars Drive, from the dining hall to Mesa Verde plaza.
  const north: PlanPoint[] = [[-478.9, -538.1], [-473, -536.9], [-464.2, -534.6], [-455, -533.7], [-446, -533.5], [-437.6, -534], [-429.6, -534.9]];
  const south: PlanPoint[] = [[-480, -535.3], [-470.4, -531], [-461, -528.2], [-453, -526.9], [-446, -526.4], [-433.4, -526.6], [-429.6, -526.8]];
  const deck = orientRing([...north, ...[...south].reverse()]);
  s.prism(plaster, deck, up(11.35), up(12.06)); s.prism(paving, deck, up(12.05), up(12.1)); s.deck(deck, up(11.4), up(12.1));
  s.band(band, deck, up(11.62), up(11.86), 0, 0.03);
  for (const [line_, from] of [[north, 2], [south, 0]] as const) s.rail(line_.slice(from).map(([x, z]) => [x, up(12.1), z] as Vec3), steel, { height: 1.07, infill: 'pickets' });
  for (const [x, z, w] of [[-470, -533.4, 2.6], [-456, -530.3, 5], [-438.6, -530.2, 5]] as const) s.box(plaster, x, z, groundAsl(x, z) - 0.6, up(11.4), 0.7, w, 0, true);

  const { colliders = [] } = s.finish();
  return { group: s.batch.finish(), colliders };
}
