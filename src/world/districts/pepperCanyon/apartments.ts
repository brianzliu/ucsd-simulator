import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { groundAsl, Site, turned, windows, type Vec3 } from '../sio/kit';
import { coolGlass, hash } from './shared';

/** Gabled block: centre, length along the ridge and depth across it (over the eaves). */
type Unit = [x: number, z: number, w: number, d: number];
interface Cluster {
  /** Traced blocks. Without them the mapped footprint is cut into blocks. */
  units?: Unit[];
  storeys: number;
  shingle: number;
  /** Flat sheds and carports between blocks. */
  flat?: Unit[];
  yaw?: number;
  plain?: boolean;
}

const YAW = -0.36, STOREY = 2.75;

/** Pepper Canyon apartments: cream stucco walk-ups with shingle gables, wooden stairs and balconies. */
const cluster = ({ units: traced, storeys, shingle, flat = [], yaw = YAW, plain }: Cluster): FacadeBuilder => (context) => {
  const s = Site.facade(context), { m } = s;
  const stucco = s.tone(0xe3d6bd), roof = s.pattern('shingle', shingle), trim = m.plain(0x5a4334, 0.8), glass = coolGlass(m, 0x27333a), frame = m.plain(0x2f2c29, 0.6);
  const pale = m.plain(0xdedcd4, 0.9), door = m.plain(0x7a5a43, 0.8);
  const units = traced ?? blocks(context.rings[0].map(([x, z]) => [x + context.origin.x, z + context.origin.z] as const), yaw);
  units.forEach(([x, z, w, d], index) => {
    const c = Math.cos(yaw), k = Math.sin(yaw), at = (u: number, v: number, y: number): Vec3 => [x + u * c + v * k, y, z - u * k + v * c];
    const ring = turned(x, z, w - 1, d - 1.4, yaw);
    const base = Math.max(...[[0, 0], [-w / 2, 0], [w / 2, 0], [0, d / 2], [0, -d / 2]].map(([u, v]) => { const p = at(u, v, 0); return groundAsl(p[0], p[2]); })) + 0.1;
    const eave = base + storeys * STOREY;
    const rows = Array.from({ length: storeys }, (_, i) => [base + i * STOREY + 0.95, base + i * STOREY + 2.2] as const);
    s.walls(ring, eave, stucco, (e) => windows(e, { rows, pitch: 3.3, width: 1.35, cols: 2, frame, end: 1.1 }), { glass, depth: 0.16 });
    s.pitched(roof, x, z, w, d, yaw, eave + 0.1, d * 0.17, false, trim, stucco);
    if (plain) { const [px, , pz] = at(-w * 0.22, d / 2 - 0.66, 0); s.box(door, px, pz, base, base + 2.1, 1.8, 0.12, yaw); return; }
    // Balcony on the garden side and an open stair at the gable.
    const u = (hash(index * 7 + x) - 0.5) * w * 0.3;
    for (let f = 1; f < storeys; f++) {
      const y = base + f * STOREY, [bx, , bz] = at(u, d / 2 - 0.1, 0);
      s.box(trim, bx, bz, y - 0.2, y, 3.6, 1.3, yaw);
      s.rail([at(u - 1.8, d / 2 + 0.5, y), at(u + 1.8, d / 2 + 0.5, y)], trim, { infill: 'none', height: 1, collide: false });
      s.box(trim, ...flatten(at(u, d / 2 + 0.5, 0)), y + 0.1, y + 0.9, 3.5, 0.06, yaw);
      s.box(door, ...flatten(at(u, d / 2 - 0.68, 0)), y, y + 2.1, 1.7, 0.1, yaw);
    }
    s.box(door, ...flatten(at(u, d / 2 - 0.68, 0)), base, base + 2.1, 0.95, 0.1, yaw);
  });
  for (const [x, z, w, d] of flat) {
    const base = groundAsl(x, z);
    s.box(stucco, x, z, base - 0.8, base + 2.7, w - 0.5, d - 0.5, yaw, true);
    s.box(pale, x, z, base + 2.7, base + 2.95, w, d, yaw);
  }
  return s.finish();
};
/** Cuts a footprint into gabled blocks about 11.5 m along the ridge and at most 16 m deep. */
function blocks(ring: readonly PlanPoint[], yaw: number): Unit[] {
  const c = Math.cos(yaw), k = Math.sin(yaw);
  const local = ring.map(([x, z]): PlanPoint => [x * c - z * k, x * k + z * c]), us = local.map(([u]) => u);
  const low = Math.min(...us), n = Math.max(1, Math.round((Math.max(...us) - low) / 11.5)), step = (Math.max(...us) - low) / n;
  return Array.from({ length: n }, (_, i) => low + (i + 0.5) * step).flatMap((u) => {
    const cuts = local.flatMap((a, i) => {
      const b = local[(i + 1) % local.length];
      return (a[0] > u) === (b[0] > u) ? [] : [a[1] + (b[1] - a[1]) * (u - a[0]) / (b[0] - a[0])];
    }).sort((a, b) => a - b);
    const units: Unit[] = [];
    for (let i = 0; i + 1 < cuts.length; i += 2) {
      const deep = cuts[i + 1] - cuts[i], rows = Math.max(1, Math.ceil(deep / 16));
      if (deep < 5) continue;
      for (let r = 0; r < rows; r++) {
        const v = cuts[i] + deep * (r + 0.5) / rows;
        units.push([u * c + v * k, -u * k + v * c, step + 0.6, deep / rows + 0.9]);
      }
    }
    return units;
  });
}
const flatten = ([x, , z]: Vec3): [number, number] => [x, z];

/** Long white portable beside the station loop. */
const trailer: FacadeBuilder = (context) => {
  const s = Site.facade(context), wall = s.pattern('seam', 0xd8d6cd), roof = context.materials.plain(0xe9e8e3, 0.9), frame = context.materials.plain(0x4b4f52, 0.6);
  const ring = turned(568.2, 280, 19, 8, -0.75), top = Math.max(...ring.map(([x, z]) => groundAsl(x, z))) + 3.4;
  s.walls(ring, top, wall, (e) => windows(e, { rows: [[top - 2.2, top - 1.1]], pitch: 3.6, width: 1.4, cols: 2, frame }), { glass: coolGlass(context.materials, 0x27333a) });
  s.flatRoof(ring, top, roof, roof, 0.15);
  return s.finish();
};

const BROWN = 0x7a5643, GREY = 0x6f625a;
/** Blocks east of the car park share the system; their positions come from the mapped footprints. */
const EAST = Object.fromEntries(['100_911401516', '200_911401515', '300_31842149', '400_31810537', '500_31844028', '600_31840207', '700_31842288', '800_31816857',
  '900_31844002', '1000_31843377', '1100_31844295', '1200_31839344', '1700_31843591', '1800_31843608'].map((id) => [`osm_${id}`, cluster({ storeys: 3, shingle: GREY })]));

/** Unit positions traced from the 6 px/m orthophoto. */
export const apartments: Record<string, FacadeBuilder> = {
  ...EAST,
  osm_c_581651691: cluster({ storeys: 2, shingle: BROWN }),
  osm_lodge_585280407: cluster({ storeys: 2, shingle: GREY, plain: true }),
  osm_a_31844360: cluster({ storeys: 2, shingle: BROWN, units: [[565, 243.6, 12, 13.5], [581, 251, 12.5, 11], [587.4, 232.6, 12.5, 13], [603.7, 240.6, 12.5, 14]], flat: [[584.3, 241.8, 9, 7]] }),
  osm_b_581651690: cluster({ storeys: 2, shingle: BROWN, units: [[627, 248.6, 12.5, 14], [643.6, 254, 12.5, 13.5], [636.6, 272.4, 12.5, 12]], flat: [[640, 263.2, 9, 7]] }),
  osm_e_585267153: cluster({ storeys: 2, shingle: BROWN, units: [[594.6, 294.2, 12.5, 14], [611.7, 299, 12.5, 14], [606.6, 316.3, 12.5, 12]], flat: [[607.6, 307.6, 9, 7]] }),
  osm_d_585267154: cluster({ storeys: 2, shingle: BROWN, units: [[634.6, 308.8, 12.5, 14], [650.7, 315.2, 12.5, 14], [628.4, 327.3, 12.5, 12]], flat: [[631.3, 317.7, 9, 6]] }),
  osm_pepper_canyon_assistant_dean_s_resid_31819817: cluster({ storeys: 2, shingle: GREY, units: [[645.7, 338.6, 14, 13], [657.6, 346.4, 13, 12]] }),
  osm_1300_911401519: cluster({ storeys: 2, shingle: GREY, units: [[671, 382, 22.5, 11]] }),
  osm_1400_31816432: cluster({ storeys: 3, shingle: GREY, units: [[627.6, 358.8, 14, 13], [639.6, 363.6, 11, 12], [649.6, 366, 11, 13]] }),
  osm_1500_911401518: cluster({ storeys: 3, shingle: GREY, units: [[646.6, 394.2, 13, 13], [662, 394.6, 11, 12], [665.6, 402.6, 12, 12], [676.8, 410.6, 13, 13]] }),
  osm_1600_31842936: cluster({ storeys: 3, shingle: GREY, units: [[624, 404.2, 13, 12], [632, 414, 12, 12], [640.6, 420.6, 12, 12], [650.4, 428.8, 14, 13]] }),
  osm_pepper_canyon_market_31841315: cluster({ storeys: 1, shingle: BROWN, plain: true, units: [[624.4, 222.4, 25.6, 11.5]] }),
  osm_bldg_31841184: trailer,
  osm_foodworx_31839265: cluster({ storeys: 1, shingle: BROWN, plain: true, units: [[675.6, 261.4, 17, 14.5]] }),
};
