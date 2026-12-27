import type { PlanPoint } from '../facadeKit';

type Vec3 = readonly [number, number, number];
/** Slope of the whole village's grid. Nothing here reads the ground, so the door list can use it before the terrain loads. */
export const YAW = -0.36;
/** Gabled block: centre, length along the ridge and depth across it (over the eaves). */
export type Unit = [x: number, z: number, w: number, d: number];
export interface Cluster {
  /** Traced blocks. Without them the mapped footprint is cut into blocks. */
  units?: Unit[];
  storeys: number;
  shingle: number;
  /** Flat sheds and carports between blocks. */
  flat?: Unit[];
  yaw?: number;
  /** Block whose front door carries the name mat, where the first one faces a neighbour. */
  entry?: number;
  /** Two-storey Matthews houses, with inside stairs and patios. */
  house?: boolean;
}


export type Local = (u: number, v: number, y?: number) => Vec3;
export const frameOf = ([x, z]: Unit, yaw: number): Local => { const c = Math.cos(yaw), k = Math.sin(yaw); return (u, v, y = 0) => [x + u * c + v * k, y, z - u * k + v * c]; };
/** Is the plan point inside another block, with a little room round it? */
export const taken = (units: readonly Unit[], self: Unit, yaw: number, [x, , z]: Vec3) => units.some((q) => {
  if (q === self) return false;
  const c = Math.cos(yaw), k = Math.sin(yaw), dx = x - q[0], dz = z - q[1];
  return Math.abs(dx * c - dz * k) < q[2] / 2 + 0.1 && Math.abs(dx * k + dz * c) < q[3] / 2;
});

/** Long side and end that stay clear of the neighbouring blocks: the stair and front door go there. North-east is uphill and preferred. */
export function frontsOf(units: readonly Unit[], yaw: number): { side: number; end: number; cost: number }[] {
  const used: Vec3[] = [];
  return units.map((unit) => {
    const at = frameOf(unit, yaw), [, , w, d] = unit;
    let best = { side: -1, end: 1, cost: Infinity }, zone: Vec3[] = [];
    for (const side of [-1, 1]) for (const end of [1, -1]) {
      const spots = [0.4, 3, 6, w - 2.1].flatMap((u) => [0.6, 2.6].map((v) => at(end * (w / 2 - u), side * (d / 2 + v))));
      const crowded = spots.filter(([x, , z]) => used.some((q) => Math.hypot(q[0] - x, q[2] - z) < 2.2)).length;
      const cost = spots.filter((p) => taken(units, unit, yaw, p)).length * 10 + crowded * 2 + (side > 0 ? 0.6 : 0) + (end < 0 ? 0.3 : 0);
      if (cost < best.cost) { best = { side, end, cost }; zone = spots; }
    }
    used.push(...zone);
    return best;
  });
}

/** Front door of a block, along the ridge from its middle. */
export const doorAt = (w: number, end: number) => -end * (w / 2 - 2.1);


const BROWN = 0x7a5643, GREY = 0x6f625a;
const MAPPED = ['100_911401516', '200_911401515', '300_31842149', '400_31810537', '500_31844028', '600_31840207', '700_31842288', '800_31816857',
  '900_31844002', '1000_31843377', '1100_31844295', '1200_31839344', '1700_31843591', '1800_31843608'];
/** Unit positions traced from the 6 px/m orthophoto. Blocks in `MAPPED` are cut from their mapped footprints. */
export const PLANS: Record<string, Cluster> = {
  ...Object.fromEntries(MAPPED.map((id) => [`osm_${id}`, { storeys: 3, shingle: GREY, ...id.startsWith('1000_') ? { entry: 2 } : {} }])),
  osm_c_581651691: { storeys: 2, shingle: BROWN, house: true, units: [[699.6, 278, 12.5, 14], [717.4, 284, 12.5, 13.5], [710.6, 300.6, 12.5, 12], [727, 304.8, 12.5, 14]], flat: [[713.6, 291.8, 9, 6]] },
  osm_a_31844360: { storeys: 2, shingle: BROWN, house: true, units: [[565, 243.6, 12, 13.5], [581, 251, 12.5, 11], [587.4, 232.6, 12.5, 13], [603.7, 240.6, 12.5, 14]], flat: [[584.3, 241.8, 9, 7]] },
  osm_b_581651690: { storeys: 2, shingle: BROWN, house: true, units: [[627, 248.6, 12.5, 14], [643.6, 254, 12.5, 13.5], [636.6, 272.4, 12.5, 12]], flat: [[640, 263.2, 9, 7]] },
  osm_e_585267153: { storeys: 2, shingle: BROWN, house: true, units: [[594.6, 294.2, 12.5, 14], [611.7, 299, 12.5, 14], [606.6, 316.3, 12.5, 12]], flat: [[607.6, 307.6, 9, 7]] },
  osm_d_585267154: { storeys: 2, shingle: BROWN, house: true, units: [[634.6, 308.8, 12.5, 14], [650.7, 315.2, 12.5, 14], [628.4, 327.3, 12.5, 12]], flat: [[631.3, 317.7, 9, 6]] },
  osm_pepper_canyon_assistant_dean_s_resid_31819817: { storeys: 3, shingle: GREY, units: [[645.7, 338.6, 14, 13], [657.6, 346.4, 13, 12]] },
  osm_1300_911401519: { storeys: 2, shingle: GREY, units: [[671, 382, 22.5, 11]] },
  osm_1400_31816432: { storeys: 3, shingle: GREY, units: [[627.6, 358.8, 14, 13], [639.6, 363.6, 11, 12], [649.6, 366, 11, 13]] },
  osm_1500_911401518: { storeys: 3, shingle: GREY, units: [[646.6, 394.2, 13, 13], [662, 394.6, 11, 12], [665.6, 402.6, 12, 12], [676.8, 410.6, 13, 13]] },
  osm_1600_31842936: { storeys: 3, shingle: GREY, units: [[624, 404.2, 13, 12], [632, 414, 12, 12], [640.6, 420.6, 12, 12], [650.4, 428.8, 14, 13]] },
};


/** Door used for each building's portal: the first block's front door. */
export function apartmentDoor(id: string, ring: readonly PlanPoint[]): readonly [number, number, number] | undefined {
  const plan = PLANS[id];
  if (!plan) return undefined;
  const yaw = plan.yaw ?? YAW, units = plan.units ?? blocks(ring, yaw);
  const placed = frontsOf(units, yaw), fronts = units.map((unit, i) => ({ unit, ...placed[i] })).sort((a, b) => a.cost - b.cost), { unit, side, end } = plan.entry === undefined ? fronts[0] : fronts.find((front) => front.unit === units[plan.entry!])!;
  const [x, , z] = frameOf(unit, yaw)(doorAt(unit[2], end), side * (unit[3] / 2 - 0.7 + 2.1));
  return [x, z, yaw + (side < 0 ? Math.PI : 0)];
}

/** Cuts a footprint into gabled blocks about 11.5 m along the ridge and at most 16 m deep. */
export function blocks(ring: readonly PlanPoint[], yaw: number): Unit[] {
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
