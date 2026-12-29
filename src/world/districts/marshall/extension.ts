import type { DistrictMaterials, FacadeBuilder, FacadeEdge, FacadeResult, PlanPoint } from '../facadeKit';
import { edgesOf, orientRing } from '../facadeKit';
import { groundAsl, lowest, offsetRing, rect, Site, type Opening } from '../sio/kit';
import { asl } from './plan';

/*
 * The Extension complex: one-storey offices in grey ribbed plywood under a deep pale fascia, joined by dark timber
 * pergolas, and modular trailers with small framed windows. Outlines are mapped, heights come from lidar, and
 * materials from visitor photographs. Which bays are glazed, and most doors, are estimated.
 */
interface Block {
  letter: string;
  ring: readonly PlanPoint[];
  /** World height of the ground outside and of the roof above it. */
  ground: number; height: number;
  kind: 'office' | 'trailer';
  door: PlanPoint;
  /** Turn the ramp of a trailer to the shorter side of its door. */
  flip?: boolean;
  /** Roofed porches on posts. */
  porches?: readonly (readonly [x0: number, z0: number, x1: number, z1: number])[];
  roof: number; metal?: boolean;
  /** Units pushed together under one flat roof: battens over their joints, as x or z lines. */
  joints?: { axis: 'x' | 'z'; at: readonly number[] };
  vents?: readonly PlanPoint[];
}

const BLOCKS: Record<string, Block> = {
  osm_b_31838907: { letter: 'B', kind: 'office', ground: 7.45, height: 3.35, roof: 0xe9e9e4, door: [-549.5, -107], vents: [[-552.4, -100.4], [-552.8, -86.5], [-552.8, -82.6], [-550, -81.3]],
    ring: [[-559.6, -71.7], [-559.9, -106.9], [-546.1, -107], [-545.9, -82.8], [-545.8, -71.7], [-549.8, -71.7], [-549.8, -74.1], [-555.9, -74], [-555.9, -71.7]] },
  osm_d_31840760: { letter: 'D', kind: 'office', ground: 7.6, height: 3.5, roof: 0xdededa, door: [-528, -109.35], vents: [[-532.3, -119.8], [-532.7, -113.8]],
    ring: [[-541.5, -109.2], [-541.7, -121.6], [-534.3, -121.7], [-534.3, -122.8], [-532.3, -122.8], [-532.3, -124.3], [-519.3, -124.5], [-519.1, -115.8], [-521.4, -115.8], [-521.3, -109.5], [-532.2, -109.3]] },
  osm_e_31808133: { letter: 'E', kind: 'office', ground: 7.9, height: 3.3, roof: 0xdededa, door: [-512.2, -102.6], porches: [[-515.2, -104.4, -509, -102.7]], vents: [[-515.6, -95.6]],
    ring: [[-509.7, -84.8], [-521.1, -84.6], [-521.4, -100.5], [-515.2, -100.6], [-515.3, -102.5], [-509, -102.7], [-509, -100.7], [-508.9, -97.3], [-510.9, -97.2], [-510.8, -92.2], [-509.9, -92.2]] },
  osm_h_1112153938: { letter: 'H', kind: 'office', ground: 7.6, height: 3.5, roof: 0xe9e9e4, door: [-532.8, -162], porches: [[-534.3, -162, -531.2, -160.2], [-523.65, -170.2, -522.2, -166.4]], vents: [[-534.2, -172.5], [-529.9, -169], [-532, -166.4], [-537.6, -170]],
    ring: [[-542.2, -161.9], [-542.3, -173.6], [-523.7, -173.7], [-523.6, -162.1]] },
  osm_j_31809850: { letter: 'J', kind: 'office', ground: 7.55, height: 3.5, roof: 0xc9c5ba, door: [-536.4, -137.5], porches: [[-538.4, -137.5, -534.3, -135.7]], vents: [[-536, -149.2], [-536.3, -144.8]],
    ring: [[-530.4, -156], [-530.2, -137.6], [-542, -137.4], [-542.2, -155.9]] },
  osm_k_31808523: { letter: 'K', kind: 'office', ground: 7.75, height: 3.5, roof: 0xf0f0ec, door: [-509.3, -137.8], porches: [[-511.8, -137.7, -506.7, -135.4], [-512, -161.2, -507.7, -158.5]], vents: [[-512.3, -149.4], [-506.5, -149.5], [-512.3, -147.2], [-506.5, -147.3]],
    ring: [[-501.8, -137.9], [-517.3, -137.6], [-517.5, -144.9], [-520.5, -144.8], [-520.6, -151.1], [-517.6, -151.1], [-517.7, -158.3], [-502.2, -158.7]] },
  osm_g_31839469: { letter: 'G', kind: 'trailer', ground: 7.45, height: 3.3, roof: 0xe4e3dc, door: [-548.2, -127.5], ring: [[-548.1, -115.2], [-555.8, -115.2], [-555.9, -134.6], [-548.2, -134.6]] },
  osm_n_31844528: { letter: 'N', kind: 'trailer', ground: 7.35, height: 3.4, roof: 0xd9d8cc, door: [-548.2, -152], ring: [[-548.2, -145.5], [-555.7, -145.5], [-555.8, -165.4], [-548.2, -165.4]] },
  osm_m_31841321: { letter: 'M', kind: 'trailer', ground: 7.7, height: 3.3, roof: 0xe2e1d8, door: [-504, -166.2], ring: [[-502.1, -166.2], [-517.9, -166.2], [-517.9, -174], [-502.1, -174]] },
  osm_o_west_1581730799: { letter: 'O', kind: 'trailer', ground: 11.35, height: 3.5, roof: 0xa9b3ae, metal: true, door: [-473.5, -107.5], flip: true, ring: [[-481.1, -120], [-473.6, -120.1], [-473.5, -101.8], [-481, -101.8]] },
  osm_o_east_1581730800: { letter: 'O', kind: 'trailer', ground: 11.8, height: 3.5, roof: 0xa9b3ae, metal: true, door: [-459.5, -112.65], ring: [[-473.6, -120.1], [-455, -120.2], [-454.9, -112.7], [-473.5, -112.6]] },
  osm_a_1112668821: { letter: 'A', kind: 'office', ground: 8.15, height: 3.3, roof: 0xe6e4de, door: [-536.2, -46.85], porches: [[-537.9, -53.2, -534.5, -46.9], [-541, -55.6, -530.6, -53.2]], vents: [[-541.8, -41.2], [-535.4, -39.4], [-531, -42.6]],
    ring: [[-542.7, -48.5], [-542.6, -46.8], [-533.2, -46.9], [-533.2, -48.5], [-527.7, -48.6], [-527.6, -37.3], [-546.4, -37], [-546.5, -48.5]] },
  osm_c_1581730804: { letter: 'C', kind: 'office', ground: 8.1, height: 3.3, roof: 0xe9e8e4, door: [-518.6, -60.2], porches: [[-521.6, -62.2, -518.7, -58.2]], vents: [[-515, -61], [-508.4, -67.4], [-506, -58.5], [-511.4, -75.4]],
    ring: [[-520, -70.9], [-511.8, -70.9], [-511.8, -79.4], [-503.2, -79.4], [-503.1, -53.1], [-508.9, -53.1], [-508.9, -55.7], [-518.6, -55.7], [-518.6, -64.8], [-519.9, -64.8]] },
  osm_f_31841108: { letter: 'F', kind: 'office', ground: 8, height: 3.3, roof: 0xd9d6cd, door: [-526.35, -72.6], porches: [[-526.3, -80, -523.7, -70.4], [-539.2, -79.6, -536.4, -70.6]], vents: [[-531.6, -72.8], [-528.6, -77], [-532.6, -69.8], [-530.8, -69.8]],
    ring: [[-536.2, -66.1], [-536.4, -80.4], [-526.4, -80.5], [-526.3, -66.2]] },
  osm_bldg_782902694: { letter: '', kind: 'trailer', ground: 8.75, height: 3.3, roof: 0xdedbd3, door: [-551.93, -29], joints: { axis: 'x', at: [-556] }, ring: [[-559.7, -44.5], [-552.2, -44.6], [-551.7, -15], [-559.2, -14.9]] },
  osm_bldg_782902693: { letter: '', kind: 'trailer', ground: 9.2, height: 3.5, roof: 0xe4e2dc, door: [-541.4, -25.8], joints: { axis: 'z', at: [-22.2, -18.55, -14.9] }, vents: [[-544.8, -20.4], [-544.8, -13], [-530.6, -20.4], [-530.6, -13]], ring: [[-526.9, -25.8], [-548.6, -25.8], [-548.6, -11.3], [-526.9, -11.3]] },
  osm_bldg_782902692: { letter: '', kind: 'trailer', ground: 9.25, height: 3.3, roof: 0xdfdcd4, door: [-523.5, -19], flip: true, joints: { axis: 'x', at: [-519.6] }, vents: [[-520.8, -9]], ring: [[-523.5, -28.2], [-515.7, -28.2], [-515.7, -6.4], [-523.5, -6.4]] },
  osm_p_628631363: { letter: 'P', kind: 'trailer', ground: 11.8, height: 3.5, roof: 0xeeeeea, metal: true, door: [-462.6, -102.35], ring: [[-470.5, -109.8], [-470.4, -102.3], [-454.9, -102.4], [-454.9, -109.9]] },
};

function paints(site: Site) {
  const { m } = site;
  return {
    siding: site.pattern('boardsV', 0xa39e8e, 0.92), panel: site.tone(0x9c9889, 0.92), fascia: site.tone(0xc4c0b1, 0.85), post: m.plain(0xc9c5b6, 0.7), soffit: m.plain(0x77736a, 0.95),
    frame: m.plain(0x3a3c3b, 0.5, 0.4), door: m.plain(0x6d6a60, 0.6, 0.1), unit: m.plain(0xbfc0ba, 0.6, 0.2), lamp: m.plain(0x3a3835, 0.6, 0.3), rail: m.plain(0x26282a, 0.5, 0.4),
    timber: site.tone(0x34383c, 0.9), concrete: site.tone(0xb9b3a5), skirt: site.tone(0x7d7a6e, 0.95),
  };
}
type Paints = ReturnType<typeof paints>;

function block(site: Site, mat: Paints, b: Block) {
  const ring = orientRing(b.ring), g = asl(b.ground), office = b.kind === 'office', top = g + b.height, floor = g + (office ? 0.05 : 0.38);
  const fascia = office ? 0.62 : 0.2, under = top - fascia;
  const roof = b.metal ? site.pattern('seam', b.roof, 0.5, 0.3) : site.tone(b.roof, 0.8);
  const on = (edge: FacadeEdge) => {
    const [x, z] = b.door, u = (x - edge.a[0]) * edge.dir[0] + (z - edge.a[1]) * edge.dir[1];
    return u > 0.4 && u < edge.length - 0.4 && Math.abs((x - edge.a[0]) * edge.normal[0] + (z - edge.a[1]) * edge.normal[1]) < 0.35 ? u : undefined;
  };
  const longest = Math.max(...edgesOf(ring).map((e) => e.length));
  site.walls(ring, top - 0.12, mat.siding, (edge) => {
    const at = on(edge), openings: Opening[] = [], n = Math.abs(Math.round(edge.a[0] * 3 + edge.a[1] * 5));
    if (at !== undefined) openings.push({ u0: at - 0.95, u1: at + 0.95, y0: floor, y1: floor + 2.1, cols: 2, frame: mat.frame, door: true });
    const clear = (u0: number, u1: number) => at === undefined || u1 < at - 1.1 || u0 > at + 1.1;
    if (office) {
      // Bays of tall glass between pale posts, broken by plain siding.
      const bays = edge.length < 3 ? 0 : Math.round(edge.length / 1.95), pitch = edge.length / Math.max(1, bays);
      for (let i = 0; i < bays; i++) {
        if ((i + n) % 5 > 2 || (i === 0 || i === bays - 1) && bays > 3) continue;
        const u0 = pitch * i + 0.12, u1 = pitch * (i + 1) - 0.12;
        if (clear(u0, u1)) openings.push({ u0, u1, y0: g + 0.4, y1: g + 2.05, cols: 2, frame: mat.frame });
      }
    } else if (edge.length > longest - 1) {
      const count = Math.floor((edge.length - 1.4) / 2.2), pitch = (edge.length - 1.4) / count;
      for (let i = 0; i < count; i++) {
        const u = 0.7 + pitch * (i + 0.5);
        if (clear(u - 0.5, u + 0.5)) openings.push({ u0: u - 0.48, u1: u + 0.48, y0: floor + 0.92, y1: floor + 2.02, cols: 1, frame: mat.frame });
      }
    }
    for (const o of openings) {
      const trim = (u0: number, u1: number, y0: number, y1: number) => site.onEdge(mat.post, edge, u0, u1, y0, y1, 0, 0.035);
      if (office) {
        for (const u of [o.u0 - 0.1, o.u1]) trim(u, u + 0.1, o.door ? floor : g + 0.3, under);
        site.onEdge(mat.panel, edge, o.u0, o.u1, o.y1, under, 0, 0.015);
        trim(o.u0, o.u1, o.y1, o.y1 + 0.07);
      } else {
        for (const u of [o.u0 - 0.09, o.u1]) trim(u, u + 0.09, o.y0 - (o.door ? 0 : 0.09), o.y1 + 0.09);
        trim(o.u0, o.u1, o.y1, o.y1 + 0.09);
        if (!o.door) trim(o.u0, o.u1, o.y0 - 0.09, o.y0);
      }
    }
    return openings;
  }, { depth: 0.16 });
  site.deck(ring, top - 0.6, top, 2);

  if (office) {
    const eave = offsetRing(ring, 0.75);
    site.prism(mat.soffit, eave, under - 0.03, under);
    site.prism(mat.fascia, eave, under, top - 0.1);
    site.prism(roof, offsetRing(ring, 0.7), top - 0.1, top - 0.04);
    site.band(mat.fascia, eave, top - 0.1, top + 0.06, -0.12, 0.12);
    site.band(mat.post, eave, top + 0.06, top + 0.09, -0.14, 0.17);
  } else {
    // A trailer: low skirt, shallow roof, gutters with a downpipe at two corners and lamps along the wall.
    site.band(mat.skirt, ring, g - 0.5, floor - 0.05, 0, 0.03);
    const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), w = Math.max(...xs) - Math.min(...xs), d = Math.max(...zs) - Math.min(...zs);
    const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cz = (Math.max(...zs) + Math.min(...zs)) / 2, along = w > d;
    if (b.joints) {
      const { axis, at } = b.joints, eave = offsetRing(ring, 0.28), y = top - 0.1;
      site.prism(mat.fascia, eave, y - 0.24, y); site.prism(roof, offsetRing(eave, -0.05), y, y + 0.05);
      for (const v of at) axis === 'x' ? site.box(mat.post, v, cz, y + 0.05, y + 0.13, 0.22, d + 0.5) : site.box(mat.post, cx, v, y + 0.05, y + 0.13, w + 0.5, 0.22);
    } else site.pitched(roof, cx, cz, Math.max(w, d) + 0.35, Math.min(w, d) + 0.5, along ? 0 : Math.PI / 2, top - 0.02, 0.28, b.letter === 'M', mat.fascia, mat.siding, 0.16);
    site.band(mat.fascia, ring, top - 0.22, top - 0.05, 0, 0.1);
    for (const edge of edgesOf(ring)) {
      if (edge.length < longest - 1) {
        // Air conditioner on the end wall.
        site.onEdge(mat.unit, edge, edge.length / 2 - 0.5, edge.length / 2 + 0.5, floor + 0.35, floor + 2.1, 0, 0.42);
        continue;
      }
      site.onEdge(mat.fascia, edge, 0.12, 0.21, g, top - 0.2, 0, 0.08);
      for (let u = 2.9; u < edge.length - 1; u += 4.4) site.onEdge(mat.lamp, edge, u - 0.09, u + 0.09, floor + 2.22, floor + 2.42, 0, 0.13);
    }
  }
  for (const [x, z] of b.vents ?? []) { site.box(mat.unit, x, z, top - 0.05, top + 0.42, 0.55, 0.55); site.box(mat.lamp, x, z, top + 0.42, top + 0.47, 0.68, 0.68); }

  for (const [x0, z0, x1, z1] of b.porches ?? []) {
    const outline = rect(x0, z0, x1, z1), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    site.prism(mat.soffit, outline, under - 0.35, under - 0.31);
    site.prism(mat.fascia, outline, under - 0.31, under - 0.02);
    site.prism(roof, offsetRing(outline, -0.1), under - 0.02, under);
    site.box(mat.concrete, cx, cz, g - 0.4, g + 0.05, x1 - x0, z1 - z0, 0, true, true);
    // Posts at the corners away from the building.
    const mx = ring.reduce((s, p) => s + p[0], 0) / ring.length, mz = ring.reduce((s, p) => s + p[1], 0) / ring.length, wide = x1 - x0 > z1 - z0;
    for (const side of [0.15, -0.15]) {
      const x = wide ? (side > 0 ? x0 + side : x1 + side) : (cx > mx ? x1 - 0.15 : x0 + 0.15), z = wide ? (cz > mz ? z1 - 0.15 : z0 + 0.15) : (side > 0 ? z0 + side : z1 + side);
      site.box(mat.post, x, z, g - 0.3, under - 0.3, 0.14, 0.14, 0, true);
    }
  }

  const edge = edgesOf(ring).find((e) => on(e) !== undefined);
  if (!edge) return;
  const u = on(edge)!, n = edge.normal, [x, z] = b.door;
  if (b.letter) site.text(b.letter, x + n[0] * 0.05 + edge.dir[0] * 1.5, floor + 1.7, z + n[1] * 0.05 + edge.dir[1] * 1.5, Math.atan2(n[0], n[1]), 0.42, '#e9e6da', undefined, '#4b5a63');
  if (office) return;
  // Landing with a ramp along the wall and a black railing.
  const at = (s: number, out: number): readonly [number, number, number] => [edge.a[0] + edge.dir[0] * (u + s) + n[0] * out, floor - 0.02, edge.a[1] + edge.dir[1] * (u + s) + n[1] * out];
  const [lx, , lz] = at(0, 0.75), turn = (u > edge.length / 2) === !b.flip ? -1 : 1;
  site.box(mat.concrete, lx, lz, g - 0.5, floor - 0.02, 2.4, 1.5, edge.yaw, true, true);
  const foot = at(turn * 4.6, 0.75), head = at(turn * 1.15, 0.75), low: readonly [number, number, number] = [foot[0], groundAsl(foot[0], foot[2]) + 0.04, foot[2]];
  site.beam(mat.concrete, [low[0], low[1] - 0.1, low[2]], [head[0], head[1] - 0.1, head[2]], 1.3, 0.2);
  site.ramp(low, head, 1.3);
  const outer = at(turn * 4.6, 1.42), corner = at(turn * 1.2, 1.42);
  site.rail([[outer[0], low[1], outer[2]], corner], mat.rail, { infill: 'pickets', spacing: 1.7, size: 0.045, height: 0.95 });
  site.rail([at(-turn * 1.2, 0.05), at(-turn * 1.2, 1.42)], mat.rail, { infill: 'pickets', spacing: 1.4, size: 0.045, height: 0.95 });
  const [sx, , sz] = at(0, 1.68);
  site.box(mat.concrete, sx, sz, g - 0.4, g + 0.2, 2.2, 0.36, edge.yaw, true, true);
}

export const extension: Record<string, FacadeBuilder> = Object.fromEntries(Object.entries(BLOCKS).map(([id, b]) => [id, (context): FacadeResult => {
  const site = Site.facade(context);
  block(site, paints(site), b);
  return site.finish();
}]));

/** Pergolas, tables, sun sails and lawns between the offices, traced from the aerial. */
export function extensionGrounds(site: Site, materials: DistrictMaterials): void {
  const mat = paints(site), m = materials;
  // Paving and turf where the land cover reads shade as bare soil.
  site.drape(mat.concrete, [[-537, -134.9], [-501.9, -134.9], [-501.9, -132.4], [-511.3, -132.4], [-511.3, -115], [-517.8, -115], [-518.9, -124.9], [-521.6, -124.9], [-521.6, -131.4], [-537, -131.4]], 0.075, 2);
  site.drape(mat.concrete, [[-542, -157.5], [-542, -160], [-534.4, -160], [-534.4, -161.6], [-522, -161.6], [-522, -145], [-526, -145], [-526, -157.5]], 0.075, 2);
  site.drape(mat.concrete, [[-540.6, -104.6], [-526, -104.6], [-526, -83.2], [-540.6, -83.2]], 0.075, 2);
  site.drape(mat.concrete, [[-473.3, -112.5], [-455.5, -112.5], [-455.5, -110.1], [-470.8, -110.1], [-470.8, -97.6], [-473.3, -97.6]], 0.075, 1.5);
  const turf = site.ground('lawn', 0x5c7c39);
  for (const [x0, z0, x1, z1] of [[-541.4, -130.9, -522.2, -125], [-519.3, -165.4, -502, -163.6], [-519.4, -157.6, -517.9, -152]]) site.drape(turf, rect(x0, z0, x1, z1), 0.09, 1.5);

  // Dark timber walks: joists across a beam on each side, posts on both.
  const walk = (x0: number, z0: number, x1: number, z1: number, along: 'x' | 'z') => {
    const y = Math.max(groundAsl(x0, z0), groundAsl(x1, z1)) + 2.62;
    site.trellis(mat.timber, mat.timber, x0, z0, x1, z1, y, along, { posts: 3.4, pitch: 0.42 });
  };
  walk(-543.2, -107.2, -540.6, -80.6, 'z');
  walk(-540.4, -107.2, -513.8, -104.8, 'x');
  walk(-540.4, -82.9, -513.8, -80.5, 'x');
  // Round the four joined classrooms at the north end the posts stand clear of the doors.
  const shade = (x0: number, z0: number, x1: number, z1: number, along: 'x' | 'z', eastOnly = false) => {
    site.trellis(mat.timber, mat.timber, x0, z0, x1, z1, groundAsl((x0 + x1) / 2, (z0 + z1) / 2) + 2.75, along, { posts: 3.6, pitch: 0.34, eastOnly });
  };
  shade(-551.6, -28.4, -549, -7.6, 'z', true); shade(-548.9, -28.6, -526.6, -26.2, 'x'); shade(-526.5, -28.4, -523.9, -8.4, 'z'); shade(-551.6, -10.8, -523.9, -7.8, 'x', true);
  walk(-480.9, -101.4, -475.5, -98.2, 'x');

  // White sail over the court and a green one beside it.
  const sail = (x0: number, z0: number, x1: number, z1: number, rise: number, color: number) => {
    const cloth = m.plain(color, 0.95), y = groundAsl((x0 + x1) / 2, (z0 + z1) / 2) + 2.75, peak = [(x0 + x1) / 2, y + rise, (z0 + z1) / 2] as const;
    const corners = ([[x0, z0], [x0, z1], [x1, z1], [x1, z0]] as const).map(([x, z]) => [x, y, z] as const);
    corners.forEach((a, i) => {
      const b = corners[(i + 1) % 4];
      site.faces(cloth, [[a, b, peak]]);
      site.beam(mat.unit, a, b, 0.09, 0.09);
      site.column(mat.unit, a[0], a[2], groundAsl(a[0], a[2]) - 0.3, y, 0.13, true);
    });
  };
  sail(-537.9, -99, -528.8, -89.8, 1.7, 0xf0ede2);
  sail(-539.2, -87.6, -532.8, -83.8, 0.5, 0x2f6b66);

  // Round tables under umbrellas in green and white stripes.
  const green = m.plain(0x2d5a48, 0.95), white = m.plain(0xeeece3, 0.95), table = m.plain(0xd3d1c8, 0.6), seats = m.plain(0x3a3f42, 0.6, 0.3);
  for (const [i, [x, z]] of ([[-535.8, -102.2], [-532.8, -102.2], [-529.6, -101.9], [-523.6, -149.2], [-519.6, -130.8], [-518, -127], [-511.9, -129.2], [-511.9, -125], [-511.9, -120.8]] as const).entries()) {
    const y = groundAsl(x, z) + 0.06, radius = 1.3;
    site.column(table, x, z, y + 0.7, y + 0.74, 1.15, true);
    site.column(seats, x, z, y, y + 0.7, 0.09); site.column(seats, x, z, y, y + 0.04, 0.6);
    site.column(mat.unit, x, z, y + 0.7, y + 2.6, 0.045);
    for (let k = 0; k < 8; k++) {
      const a = (k + i * 0.3) * Math.PI / 4, b = a + Math.PI / 4;
      site.faces(k % 2 ? green : white, [[[x + Math.cos(a) * radius, y + 2.1, z + Math.sin(a) * radius], [x + Math.cos(b) * radius, y + 2.1, z + Math.sin(b) * radius], [x, y + 2.6, z]]]);
    }
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + i, cx = x + Math.cos(a) * 0.95, cz = z + Math.sin(a) * 0.95, yaw = Math.PI / 2 - a;
      site.box(seats, cx, cz, y + 0.42, y + 0.46, 0.42, 0.42, yaw, true);
      site.box(seats, cx + Math.cos(a) * 0.2, cz + Math.sin(a) * 0.2, y + 0.46, y + 0.85, 0.42, 0.03, yaw);
      for (const s of [-0.17, 0.17]) site.box(seats, cx - Math.sin(a) * s, cz + Math.cos(a) * s, y, y + 0.42, 0.03, 0.36, yaw);
    }
  }

  // Office L and a store room are mapped but have no building of their own in the game.
  const l: PlanPoint[] = [[-501.4, -122.5], [-501.6, -132], [-509.4, -131.8], [-509.3, -122.4]];
  block(site, mat, { letter: 'L', kind: 'office', ground: lowest(orientRing(l)) - asl(0), height: 3, roof: 0xb9b9b0, door: [-509.35, -127], ring: l, vents: [[-505.6, -127.6]] });
  site.box(mat.siding, -524.3, -154.7, groundAsl(-524.3, -154.7) - 0.4, groundAsl(-524.3, -154.7) + 2.5, 3, 5.1, 0, true);
  site.box(mat.fascia, -524.3, -154.7, groundAsl(-524.3, -154.7) + 2.5, groundAsl(-524.3, -154.7) + 2.62, 3.2, 5.3);
  // Air conditioners on the bank east of K.
  for (const z of [-150.7, -148.6, -140, -138.6]) { const g = groundAsl(-500.7, z); site.box(mat.unit, -500.7, z, g - 0.2, g + 0.95, 0.85, 0.85, 0, true); site.column(mat.lamp, -500.7, z, g + 0.95, g + 0.98, 0.62); }
  // Tented skylight on the roof of B.
  const y = asl(7.45 + 3.35), peak = [-552.5, y + 1.15, -91] as const, tent = m.plain(0xc4c1b2, 0.95), base = [[-554.7, -94], [-554.7, -88], [-550.3, -88], [-550.3, -94]] as const;
  base.forEach(([x, z], i) => { const [nx, nz] = base[(i + 1) % 4]; site.faces(tent, [[[x, y, z], [nx, y, nz], [nx, y + 0.35, nz], [x, y + 0.35, z]], [[x, y + 0.35, z], [nx, y + 0.35, nz], peak]]); });
}
