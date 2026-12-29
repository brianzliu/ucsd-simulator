import * as THREE from 'three';
import type { FacadeBuilder, FacadeContext, FacadeEdge, FacadeResult, PlanPoint } from '../facadeKit';
import { edgesOf, orientRing } from '../facadeKit';
import { groundAsl, offsetRing, rect, Site, type Opening } from '../sio/kit';
import { asl, laceStucco, PEACE_BRIDGE } from './plan';

/*
 * The nine former Marshall Residence Halls, N to V. Every floor holds two suites back to back, one facing north
 * and one facing south: a recessed patio between two single rooms, then two more rooms that step back, each with a
 * window in its return. Outlines are mapped, roof levels come from lidar, and the plan of a suite from the housing
 * office. Window sizes, doors and railings are estimated, because no photograph of these walls was found.
 */
const STOREY = 2.97;

interface Hall {
  name: string;
  ring: readonly PlanPoint[];
  /** World height of the lower roof and the storeys under it. */
  roof: number; storeys: number;
  /** Part that stands one storey higher. */
  high?: { ring: readonly PlanPoint[]; roof: number; terraces: readonly (readonly [x0: number, z0: number, x1: number, z1: number])[] };
  /** Entrance on the wall nearest this point. */
  door: PlanPoint;
  /** Walls of the stair halls, with a tall window on every floor. */
  glazed?: readonly PlanPoint[];
  /** Blank wall between two pairs of windows. */
  paired?: PlanPoint;
  lift?: readonly [x: number, z: number];
  /** Glazed doors onto the footbridge: a point on the wall and the storey, counted from 0. */
  bridge?: { at: PlanPoint; storey: number };
  skylights: readonly PlanPoint[];
  fans: readonly PlanPoint[];
  gravel: number;
}

const HALLS: Record<string, Hall> = {
  osm_solidarity_1577965881: {
    name: 'Solidarity', roof: 16.3, storeys: 4, gravel: 0xcfcabf, door: [-545.9, -253.2], paired: [-556.8, -255.2], skylights: [[-551, -257.2]], fans: [[-552.8, -254.8]],
    ring: [[-556.8, -261.1], [-555.2, -261.1], [-555.2, -261.8], [-553.9, -261.8], [-553.9, -265.8], [-550.6, -265.8], [-550.6, -263.9], [-549.4, -263.9], [-549.4, -264.8], [-547.1, -264.8], [-547.1, -263.6], [-544.7, -263.6], [-544.7, -253.2], [-547, -253.2], [-546.9, -251.4], [-547.3, -251.4], [-547.3, -245.9], [-548.7, -245.9], [-548.7, -246.7], [-550.6, -246.6], [-550.6, -244.8], [-553.5, -244.8], [-553.5, -248.6], [-555, -248.6], [-555, -249.3], [-556.8, -249.3]],
  },
  osm_revolutionary_1577965880: {
    name: 'Revolutionary', roof: 16.3, storeys: 4, gravel: 0xc6c1b5, door: [-527.4, -251.9], glazed: [[-524.6, -256]], lift: [-527.5, -254.2],
    skylights: [[-536.6, -261.1], [-536.4, -256]], fans: [[-541, -266.4], [-540.6, -248.3]],
    high: { roof: 19.4, terraces: [[-537.6, -265.6, -533.5, -263.8], [-537.6, -253.8, -533.5, -252]],
      ring: [[-538.9, -263.8], [-533.5, -263.8], [-533.5, -267.9], [-530.4, -267.9], [-530.4, -263.8], [-529.2, -263.8], [-529.2, -264.4], [-526.4, -264.4], [-526.4, -265.6], [-524.6, -265.6], [-524.6, -251.9], [-529.2, -251.9], [-529.2, -253.8], [-530, -253.8], [-530, -249.5], [-533.5, -249.5], [-533.5, -253.8], [-538.9, -253.8]] },
    ring: [[-544.7, -263.6], [-544.1, -263.4], [-544.1, -263.1], [-543.2, -263.1], [-543.2, -267.4], [-541.9, -267.4], [-541.9, -271.4], [-531.6, -271.3], [-531.6, -267.9], [-530.4, -267.9], [-530.4, -263.8], [-529.2, -263.8], [-529.2, -264.4], [-526.8, -264.4], [-526.4, -264.4], [-526.4, -265.6], [-524.6, -265.6], [-524.6, -260.2], [-524.6, -251.9], [-525.5, -251.9], [-529.2, -251.9], [-529.2, -253.8], [-530, -253.8], [-530, -249.5], [-531.3, -249.5], [-531.3, -245.7], [-541.2, -245.7], [-541.2, -249.2], [-542.4, -249.2], [-542.4, -253.3], [-544.7, -253.2]],
  },
  osm_quest_1577965879: {
    name: 'Quest', roof: 19.2, storeys: 4, gravel: 0xc2bdb1, door: [-507.3, -262], glazed: [[-505, -268.5]], skylights: [[-514.4, -267.4], [-514.2, -262.2]], fans: [[-519.6, -272.6], [-519.2, -254]],
    high: { roof: 22.35, terraces: [[-516.5, -272.2, -512.6, -270.4], [-516.5, -260.2, -512.6, -258.4]],
      ring: [[-517.7, -270.4], [-512.6, -270.4], [-512.6, -274.6], [-508.8, -274.6], [-508.8, -270.4], [-508.3, -270.4], [-508.3, -270.8], [-505, -270.8], [-505, -266.3], [-507.3, -266.3], [-507.3, -260.1], [-508.8, -260.1], [-508.8, -255.7], [-512.6, -255.7], [-512.6, -260.2], [-517.7, -260.2]] },
    ring: [[-524.6, -265.6], [-523, -265.6], [-523, -269.4], [-521.7, -269.4], [-521.7, -273.8], [-520.7, -273.8], [-520.6, -278], [-510.3, -277.9], [-510.3, -274.6], [-508.8, -274.6], [-508.8, -270.4], [-508.3, -270.4], [-508.3, -270.8], [-507.5, -270.8], [-505, -270.8], [-505, -266.3], [-507.3, -266.3], [-507.3, -260.1], [-508.8, -260.1], [-508.8, -257.7], [-508.8, -255.7], [-510, -255.7], [-510, -251.6], [-520.5, -251.6], [-520.5, -255.8], [-521.9, -255.8], [-521.9, -260.2], [-523.5, -260.2], [-524.6, -260.2]],
  },
  osm_peace_1577965876: {
    name: 'Peace', roof: 22.1, storeys: 4, gravel: 0xb3ab9c, door: [-483.4, -257.5], bridge: { at: [PEACE_BRIDGE.x, -257.5], storey: 1 }, glazed: [[-484, -268.5]], lift: [-485, -260], skylights: [[-493.2, -267.4], [-493, -262]], fans: [[-498, -272.6], [-497.8, -254]],
    high: { roof: 25.25, terraces: [[-495, -271.9, -491, -270], [-495, -259.9, -491, -258.1]],
      ring: [[-496.1, -270], [-491, -270], [-491, -274.4], [-487.8, -274.4], [-487.8, -270], [-486.3, -270], [-486.3, -270.6], [-484, -270.6], [-484, -266.4], [-481.6, -266.4], [-481.6, -257.5], [-486.5, -257.5], [-486.5, -259.7], [-487.6, -259.7], [-487.6, -255.8], [-491, -255.8], [-491, -259.9], [-496.1, -259.9]] },
    ring: [[-503, -266.3], [-501.7, -266.2], [-501.7, -269.8], [-500.4, -269.8], [-500.4, -274], [-499.1, -274], [-499, -278.1], [-489, -278.1], [-489, -274.4], [-487.8, -274.4], [-487.8, -270], [-486.7, -270], [-486.3, -270], [-486.3, -270.6], [-483.9, -270.5], [-484, -266.4], [-482, -266.4], [-481.6, -266.4], [-481.6, -259.9], [-481.6, -257.5], [-482.1, -257.5], [-482.3, -257.5], [-484.9, -257.5], [-486.5, -257.5], [-486.5, -259.7], [-487.6, -259.7], [-487.6, -255.8], [-488.9, -255.8], [-488.9, -251.9], [-499.2, -251.9], [-499.2, -255.9], [-500.6, -255.9], [-500.7, -260], [-502.1, -260], [-502.1, -263.9], [-503, -263.8]],
  },
  osm_opportunity_1577965877: {
    name: 'Opportunity', roof: 22.05, storeys: 4, gravel: 0xb3ab9c, door: [-466, -258.2], skylights: [[-471.2, -268], [-470.4, -261.5]], fans: [[-472, -259.4]],
    high: { roof: 25.25, terraces: [[-479, -273.9, -476.5, -270.3]],
      ring: [[-480.6, -270.3], [-476.5, -270.3], [-476.5, -274.5], [-466, -274.5], [-466, -270.3], [-465, -270.3], [-465, -270.7], [-463.4, -270.7], [-463.4, -264.2], [-481.6, -264.2], [-481.6, -266.4], [-480.6, -266.4]] },
    ring: [[-481.6, -266.4], [-480.6, -266.3], [-480.6, -270.3], [-479.1, -270.3], [-479, -273.9], [-477.9, -273.9], [-477.9, -278.3], [-467.2, -278.2], [-467.2, -274.5], [-466, -274.5], [-466, -270.3], [-465, -270.3], [-465, -270.7], [-463.4, -270.6], [-463.4, -259.7], [-463.8, -259.7], [-464.2, -259.7], [-464.5, -259.7], [-464.5, -260], [-465.3, -260], [-466, -260], [-466, -255.7], [-467.4, -255.7], [-467.4, -251.7], [-477.4, -251.7], [-477.4, -255.8], [-479, -255.8], [-479, -259.9], [-480.8, -259.9], [-481.6, -259.9]],
  },
  osm_narrative_1577965878: {
    name: 'Narrative', roof: 22.1, storeys: 4, gravel: 0xb3ab9c, door: [-461.7, -255], paired: [-452, -261.5], skylights: [[-459.4, -263.4]], fans: [[-457.4, -261.8]],
    ring: [[-463.4, -270.6], [-462, -270.6], [-462, -271.4], [-459.7, -271.4], [-459.7, -270.6], [-458.5, -270.6], [-458.5, -272.5], [-455, -272.5], [-455, -268.5], [-453.6, -268.5], [-453.6, -267.6], [-452, -267.6], [-452, -255.5], [-453.5, -255.5], [-453.5, -254.8], [-454.7, -254.8], [-454.7, -250.8], [-458.5, -250.8], [-458.5, -252.8], [-459.3, -252.8], [-459.3, -252.1], [-461.7, -252.1], [-461.7, -257.9], [-463.3, -257.9], [-463.8, -257.9], [-463.8, -259.7], [-463.4, -259.7]],
  },
  osm_truth_1577965882: {
    name: 'Truth', roof: 10.55, storeys: 2, gravel: 0xc9c4b8, door: [-546.6, -214.4], paired: [-556.6, -209], skylights: [[-548.6, -206.8]], fans: [[-550.4, -208]],
    ring: [[-553.9, -218.5], [-550.1, -218.5], [-550.1, -216.7], [-549.2, -216.7], [-549.2, -217.3], [-546.7, -217.3], [-546.6, -211.7], [-545.1, -211.7], [-545.1, -210], [-545.1, -199.2], [-550, -199.3], [-550, -196.6], [-553.6, -196.6], [-553.6, -201], [-554.8, -201], [-554.8, -201.8], [-556.6, -201.8], [-556.6, -203.7], [-556.7, -214.1], [-555.1, -214.1], [-555.1, -214.7], [-553.9, -214.7]],
  },
  osm_unity_1577965883: {
    name: 'Unity', roof: 10.55, storeys: 2, gravel: 0xbdb7aa, door: [-524.3, -208.4], glazed: [[-524.3, -208.5]], lift: [-527.2, -209.6], skylights: [[-534.6, -208.6], [-534.6, -202.6]], fans: [[-539.4, -213.8], [-539.4, -196]],
    high: { roof: 13.75, terraces: [[-537, -212, -532.7, -210.1], [-537, -200.1, -532.7, -198.3]],
      ring: [[-537.9, -210.1], [-532.7, -210.1], [-532.7, -214.4], [-530, -214.4], [-530, -210.1], [-528.9, -210.1], [-528.9, -212.7], [-524.3, -212.7], [-524.3, -204.3], [-522.6, -204.3], [-522.6, -198.6], [-525.7, -198.6], [-525.7, -200.1], [-529.6, -200.1], [-529.6, -196], [-532.7, -196], [-532.7, -200.1], [-537.9, -200.1]] },
    ring: [[-545.1, -210], [-543.7, -210], [-543.7, -209.7], [-542.9, -209.7], [-542.9, -213.9], [-541.6, -213.9], [-541.6, -218.3], [-531.2, -218.3], [-531.1, -214.4], [-530, -214.4], [-530, -210.1], [-528.9, -210.1], [-528.9, -212.7], [-528.4, -212.7], [-526.7, -212.7], [-525.4, -212.7], [-524.3, -212.7], [-524.3, -204.3], [-522.6, -204.3], [-522.6, -198.6], [-525.7, -198.6], [-525.7, -200.1], [-529.6, -200.1], [-529.6, -196], [-530.9, -196], [-530.9, -191.9], [-541.1, -191.9], [-541.1, -195.9], [-542.5, -195.9], [-542.5, -199.9], [-543.7, -199.9], [-543.7, -199.3], [-545.1, -199.2]],
  },
  osm_voice_1577965884: {
    name: 'Voice', roof: 13.4, storeys: 2, gravel: 0xaaa497, door: [-507.1, -198.8], skylights: [[-512.8, -203.4], [-512, -197.3]], fans: [[-514, -204.3], [-513.8, -195.9]],
    ring: [[-522.6, -204.3], [-521.4, -204.3], [-521.4, -208.9], [-520.1, -208.9], [-520.1, -213.1], [-509.8, -213.1], [-509.8, -208.8], [-508.5, -208.8], [-508.5, -204.5], [-507.1, -204.5], [-507.1, -196.9], [-508.1, -196.9], [-508.1, -186.7], [-519.9, -186.8], [-519.9, -190.6], [-521.3, -190.6], [-521.3, -194.8], [-522.6, -194.8], [-522.6, -198.6]],
  },
};

const inside = (ring: readonly PlanPoint[], x: number, z: number) => {
  let odd = false;
  ring.forEach(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length];
    if ((az > z) !== (bz > z) && x < ax + (bx - ax) * (z - az) / (bz - az)) odd = !odd;
  });
  return odd;
};

/** Parts of an edge that do not run along the higher block. */
function exposed(edge: FacadeEdge, high?: readonly PlanPoint[]): (readonly [number, number])[] {
  if (!high) return [[0, edge.length]];
  const spans: [number, number][] = [], steps = Math.max(1, Math.round(edge.length / 0.1));
  for (let i = 0; i < steps; i++) {
    const u0 = edge.length * i / steps, u1 = edge.length * (i + 1) / steps, u = (u0 + u1) / 2;
    if (inside(high, edge.a[0] + edge.dir[0] * u - edge.normal[0] * 0.25, edge.a[1] + edge.dir[1] * u - edge.normal[1] * 0.25)) continue;
    const last = spans[spans.length - 1];
    if (last && Math.abs(last[1] - u0) < 0.01) last[1] = u1; else spans.push([u0, u1]);
  }
  return spans;
}

const touches = (edge: FacadeEdge, [x, z]: PlanPoint) => {
  const u = (x - edge.a[0]) * edge.dir[0] + (z - edge.a[1]) * edge.dir[1];
  return u > 0 && u < edge.length && Math.abs((x - edge.a[0]) * edge.normal[0] + (z - edge.a[1]) * edge.normal[1]) < 0.12;
};

const PATIO = 4.2, PATIO_DEPTH = 2.3;
interface Patio { edge: FacadeEdge; u0: number; u1: number }

/** The outline with the patios cut into its two long fronts. */
function cutPatios(ring: readonly PlanPoint[]) {
  const out: PlanPoint[] = [], patios: Patio[] = [];
  for (const edge of edgesOf(ring)) {
    out.push(edge.a);
    if (Math.abs(edge.normal[1]) < 0.99 || edge.length < 9.4 || edge.length > 12.2) continue;
    const u0 = (edge.length - PATIO) / 2, u1 = u0 + PATIO;
    const at = (u: number, back: number): PlanPoint => [edge.a[0] + edge.dir[0] * u - edge.normal[0] * back, edge.a[1] + edge.dir[1] * u - edge.normal[1] * back];
    out.push(at(u0, 0), at(u0, PATIO_DEPTH), at(u1, PATIO_DEPTH), at(u1, 0));
    patios.push({ edge, u0, u1 });
  }
  return { ring: out, patios };
}

function build(context: FacadeContext, hall: Hall): FacadeResult {
  const site = Site.facade(context), { m } = site;
  const mat = {
    wall: laceStucco(m, 0xe2dbcb), coping: m.plain(0xefece2, 0.6, 0.05), gravel: site.tone(hall.gravel, 0.97), slab: site.tone(0xcfc8b8), frame: m.plain(0xa9aca9, 0.45, 0.45),
    door: m.plain(0x5d686c, 0.6, 0.15), unit: m.plain(0xeceae3, 0.6), fan: m.plain(0x4a4d4e, 0.7, 0.2), rail: m.plain(0x4c5254, 0.5, 0.4), lamp: m.plain(0x3a3835, 0.6, 0.3), joint: m.plain(0xc2baa8, 0.95),
  };
  const full = orientRing(hall.ring), { ring, patios } = cutPatios(full), high = hall.high && orientRing(hall.high.ring);
  const floors = Array.from({ length: hall.storeys }, (_, i) => hall.roof - STOREY * (hall.storeys - i));
  const same = (a: PlanPoint, b: PlanPoint) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05;
  const inPatio = (edge: FacadeEdge) => patios.some((p) => {
    const mid: PlanPoint = [(edge.a[0] + edge.b[0]) / 2 + p.edge.normal[0] * PATIO_DEPTH, (edge.a[1] + edge.b[1]) / 2 + p.edge.normal[1] * PATIO_DEPTH];
    return Math.abs(edge.length - PATIO) < 0.02 && touches(p.edge, mid);
  });
  const beside = (edge: FacadeEdge) => patios.find((p) => Math.abs(edge.normal[1] - p.edge.normal[1]) < 0.02 && (touches(p.edge, [(edge.a[0] + edge.b[0]) / 2, (edge.a[1] + edge.b[1]) / 2])));
  const doorEdge = edgesOf(ring).filter((e) => touches(e, hall.door))[0];

  /** Windows of one storey in one wall. */
  const storey = (edge: FacadeEdge, floor: number): Opening[] => {
    const pane = (u0: number, u1: number, y0 = floor + 0.95, y1 = floor + 2.3, cols = 2, rows = 1): Opening => ({ u0, u1, y0: asl(y0), y1: asl(y1), cols, rows, frame: mat.frame });
    if (hall.glazed?.some((p) => touches(edge, p))) {
      const count = Math.max(1, Math.round((edge.length - 0.6) / 2.05)), pitch = (edge.length - 0.6) / count;
      return Array.from({ length: count }, (_, i) => pane(0.3 + pitch * i + 0.14, 0.3 + pitch * (i + 1) - 0.14, floor + 0.35, floor + 2.55, 2, 2));
    }
    if (hall.paired && touches(edge, hall.paired)) {
      const l = edge.length;
      return [pane(0.45, 2.35), pane(2.75, 3.65, undefined, undefined, 1), pane(l - 3.65, l - 2.75, undefined, undefined, 1), pane(l - 2.35, l - 0.45)];
    }
    if (Math.abs(edge.normal[1]) < 0.99 || edge.length < 1) return [];
    if (inPatio(edge)) return [pane(0.5, 2.9, floor + 0.05, floor + 2.15), pane(3.2, 3.85, floor + 0.95, floor + 2.15, 1)];
    const front = beside(edge);
    if (front) {
      // The single rooms have their window at the side of the patio.
      const patioAtEnd = same(edge.b, [front.edge.a[0] + front.edge.dir[0] * front.u0, front.edge.a[1] + front.edge.dir[1] * front.u0]);
      return [patioAtEnd ? pane(edge.length - 1.75, edge.length - 0.45) : pane(0.45, 1.75)];
    }
    const width = edge.length < 1.75 ? Math.min(0.86, edge.length - 0.24) : edge.length < 3 ? 1.1 : 1.5;
    return [pane((edge.length - width) / 2, (edge.length + width) / 2, undefined, undefined, width < 1 ? 1 : 2)];
  };

  const doorAt = doorEdge ? (hall.door[0] - doorEdge.a[0]) * doorEdge.dir[0] + (hall.door[1] - doorEdge.a[1]) * doorEdge.dir[1] : 0;
  const sill = doorEdge ? groundAsl(hall.door[0] + doorEdge.normal[0] * 0.9, hall.door[1] + doorEdge.normal[1] * 0.9) + 0.04 : 0;
  site.walls(ring, asl(hall.roof - 0.2), mat.wall, (edge) => {
    let openings = floors.flatMap((floor) => storey(edge, floor));
    if (hall.bridge && touches(edge, hall.bridge.at)) {
      const u = (hall.bridge.at[0] - edge.a[0]) * edge.dir[0] + (hall.bridge.at[1] - edge.a[1]) * edge.dir[1], y0 = asl(floors[hall.bridge.storey] + 0.02);
      const out: Opening = { u0: Math.max(0.12, u - 1.05), u1: Math.min(edge.length - 0.12, u + 1.05), y0, y1: y0 + 2.4, cols: 2, frame: mat.door, door: true };
      openings = [out, ...openings.filter((o) => o.u1 < out.u0 - 0.1 || o.u0 > out.u1 + 0.1 || o.y0 > out.y1 + 0.1 || o.y1 < y0 - 0.1)];
    }
    if (!doorEdge || edge.a !== doorEdge.a) return openings;
    const door: Opening = { u0: doorAt - 0.95, u1: doorAt + 0.95, y0: sill, y1: sill + 2.2, cols: 2, fill: undefined, frame: mat.door, door: true };
    return [door, ...openings.filter((o) => o.u1 < door.u0 - 0.1 || o.u0 > door.u1 + 0.1 || o.y0 > door.y1 + 0.1)];
  }, { depth: 0.22 });
  if (doorEdge) {
    // Flat canopy over the entrance with the name on its edge.
    site.onEdge(mat.slab, doorEdge, doorAt - 1.3, doorAt + 1.3, sill + 2.38, sill + 2.78, 0, 1.1);
    site.onEdge(mat.lamp, doorEdge, doorAt - 0.12, doorAt + 0.12, sill + 2.24, sill + 2.36, 0, 0.14);
    site.onEdge(mat.slab, doorEdge, doorAt - 1.1, doorAt + 1.1, sill - 0.5, sill, -0.2, 0.75);
    const out = 0.03, n = doorEdge.normal, [x, z] = hall.door;
    site.text(hall.name, x + n[0] * (out + 1.1), sill + 2.58, z + n[1] * (out + 1.1), Math.atan2(n[0], n[1]), 0.27, '#4a4f50');
  }

  // --- Patios: a slab and a solid stucco guard on every floor, under the roof ----------------------------------------
  for (const { edge, u0, u1 } of patios) {
    for (const [i, floor] of floors.entries()) {
      const g = groundAsl(edge.a[0] + edge.dir[0] * (u0 + u1) / 2 + edge.normal[0] * 0.5, edge.a[1] + edge.dir[1] * (u0 + u1) / 2 + edge.normal[1] * 0.5);
      if (asl(floor) + 1 < g) continue;
      const at: PlanPoint = [edge.a[0] + edge.dir[0] * (u0 + u1) / 2 - edge.normal[0] * PATIO_DEPTH / 2, edge.a[1] + edge.dir[1] * (u0 + u1) / 2 - edge.normal[1] * PATIO_DEPTH / 2];
      site.box(mat.slab, at[0], at[1], asl(floor - (i ? 0.22 : 1.6)), asl(floor), PATIO, PATIO_DEPTH, edge.yaw, true, true);
      site.onEdge(mat.wall, edge, u0, u1, asl(floor - (i ? 0.3 : 2.4)), asl(floor + 1), -0.16, 0.16);
      site.onEdge(mat.coping, edge, u0, u1, asl(floor + 1), asl(floor + 1.04), -0.19, 0.21);
      site.collide(edge.a[0] + edge.dir[0] * (u0 + u1) / 2, edge.a[1] + edge.dir[1] * (u0 + u1) / 2, asl(floor - 0.3), asl(floor + 1.04), PATIO, 0.2, edge.yaw);
    }
    site.onEdge(mat.wall, edge, u0, u1, asl(hall.roof - 0.42), asl(hall.roof - 0.2), -0.16, 0.16);
  }
  // Fine control joint in the plaster at every floor.
  for (const floor of floors.slice(1)) for (const edge of edgesOf(ring)) if (!inPatio(edge) && edge.length > 1.5) site.onEdge(mat.joint, edge, 0, edge.length, asl(floor - 0.135), asl(floor - 0.115), 0, 0.006);

  // --- Roofs ---------------------------------------------------------------------------------------------------------
  const crown = (outline: readonly PlanPoint[], y: number, over?: readonly PlanPoint[]) => {
    site.prism(mat.gravel, offsetRing(outline, -0.05), asl(y - 0.2), asl(y));
    for (const edge of edgesOf(outline)) for (const [u0, u1] of exposed(edge, over)) {
      site.onEdge(mat.wall, edge, u0, u1, asl(y - 0.2), asl(y + 0.5), -0.24, 0.24);
      site.onEdge(mat.coping, edge, u0 - (u0 ? 0 : 0.05), u1 + (u1 < edge.length ? 0 : 0.05), asl(y + 0.5), asl(y + 0.57), -0.28, 0.33);
    }
  };
  crown(full, hall.roof, high);
  site.deck(full, asl(hall.roof - 1), asl(hall.roof), 2);
  if (high && hall.high) {
    const { roof, terraces } = hall.high;
    site.walls(high, asl(roof - 0.2), mat.wall, (edge) => {
      const at = terraces.find(([x0, z0, x1, z1]) => {
        const x = (x0 + x1) / 2 - edge.normal[0] * (x1 - x0) / 2, z = (z0 + z1) / 2 - edge.normal[1] * (z1 - z0) / 2;
        return Math.abs(edge.normal[1]) > 0.99 && touches(edge, [x, z]);
      });
      if (at) {
        const u = ((at[0] + at[2]) / 2 - edge.a[0]) * edge.dir[0], w = Math.min(2.4, at[2] - at[0] - 0.6);
        return [{ u0: u - w / 2, u1: u + w / 2, y0: asl(hall.roof + 0.1), y1: asl(hall.roof + 2.25), cols: 2, frame: mat.frame }];
      }
      return storey(edge, hall.roof + 0.05).filter((o) => o.y1 < asl(roof - 0.3));
    }, { y0: asl(hall.roof - 0.2), depth: 0.22 });
    crown(high, roof);
    site.deck(high, asl(roof - 1), asl(roof), 2);
    for (const [x0, z0, x1, z1] of terraces) {
      // Rim round the roof terrace of the top suite, open where it meets the walls of the block.
      for (const edge of edgesOf(rect(x0, z0, x1, z1))) {
        const mx = (edge.a[0] + edge.b[0]) / 2 + edge.normal[0] * 0.3, mz = (edge.a[1] + edge.b[1]) / 2 + edge.normal[1] * 0.3;
        if (inside(high, mx, mz)) continue;
        site.onEdge(mat.wall, edge, 0, edge.length, asl(hall.roof - 0.1), asl(hall.roof + 1), -0.2, 0.2);
        site.onEdge(mat.coping, edge, 0, edge.length, asl(hall.roof + 1), asl(hall.roof + 1.06), -0.24, 0.28);
      }
    }
  }
  const top = (x: number, z: number) => high && hall.high && inside(high, x, z) ? hall.high.roof : hall.roof;
  for (const [x, z] of hall.skylights) {
    const y = top(x, z);
    site.box(mat.unit, x, z, asl(y), asl(y + 0.62), 0.95, 1.15);
    site.box(mat.frame, x, z, asl(y + 0.62), asl(y + 0.68), 1.05, 1.25);
  }
  for (const [x, z] of hall.fans) {
    const y = top(x, z);
    site.box(mat.frame, x, z, asl(y), asl(y + 0.2), 1.35, 0.7);
    for (const dx of [-0.34, 0.34]) site.column(mat.fan, x + dx, z, asl(y + 0.2), asl(y + 0.55), 0.5);
  }
  if (hall.lift && hall.high) {
    const [x, z] = hall.lift, y = hall.high.roof, shaft = rect(x - 1.5, z - 1.7, x + 1.5, z + 1.7);
    site.prism(mat.wall, shaft, asl(y - 0.1), asl(y + 0.9));
    site.band(mat.wall, shaft, asl(y + 0.9), asl(y + 1.15), -0.22, 0.22);
    site.band(mat.coping, shaft, asl(y + 1.15), asl(y + 1.22), -0.26, 0.3);
    site.box(mat.unit, x, z, asl(y + 0.9), asl(y + 1.75), 1.1, 1.3);
    site.collideRing(shaft, asl(y), asl(y + 1.2));
  }
  EXTRAS[hall.name]?.(site, mat);
  return site.finish();
}

type Paint = Record<'wall' | 'coping' | 'slab' | 'frame' | 'rail' | 'gravel', THREE.Material>;
const EXTRAS: Record<string, (site: Site, mat: Paint) => void> = {
  /** Corridor over the walk between Quest and Peace, open below. */
  Quest(site, mat) {
    const [x0, x1, z0, z1] = [-507.25, -503.05, -266.3, -263.85], under = 10.15, roof = 22.5;
    const link = rect(x0, z0, x1, z1);
    site.walls(link, asl(roof - 0.2), mat.wall, (edge) => Math.abs(edge.normal[1]) < 0.99 ? [] : [0, 1, 2, 3].map((i) => ({
      u0: 1.1, u1: edge.length - 1.1, y0: asl(under + 1.2 + i * STOREY), y1: asl(under + 2.5 + i * STOREY), cols: 2, frame: mat.frame,
    })), { y0: asl(under), depth: 0.2 });
    site.prism(mat.slab, link, asl(under - 0.04), asl(under));
    site.flatRoof(link, asl(roof), mat.gravel, mat.wall, 0.5, mat.coping);
  },
  /** Entry porch on the east walk, and the walled terrace beside it. */
  Voice(site, mat) {
    const g = 7.52;
    site.box(mat.wall, -504.5, -204.4, asl(6.6), asl(g + 1.05), 0.2, 0.2, 0, true);
    for (const [x, z, w, d] of [[-505.75, -204.4, 2.7, 0.2], [-504.5, -202.6, 0.2, 3.8]]) {
      site.box(mat.wall, x, z, asl(6.6), asl(g + 1.05), w, d, 0, true);
      site.box(mat.coping, x, z, asl(g + 1.05), asl(g + 1.1), w + 0.06, d + 0.06);
    }
    for (const z of [-200.65, -196.95]) site.box(mat.wall, -505.75, z, asl(6.6), asl(g + 2.95), 2.7, 0.22, 0, true);
    site.box(mat.wall, -505.75, -198.8, asl(g + 2.62), asl(g + 3.35), 2.7, 3.92);
    site.box(mat.coping, -505.75, -198.8, asl(g + 3.35), asl(g + 3.42), 2.8, 4.02);
    site.box(mat.slab, -505.6, -198.8, asl(6.6), asl(g + 0.03), 2.9, 3.5, 0, true, true);
    for (const z of [-203.8, -202.9, -202]) { site.column(mat.slab, -504.95, z, asl(g - 0.1), asl(g + 0.42), 0.42); site.column(site.ground('lawn', 0x4c6b33), -504.95, z, asl(g + 0.42), asl(g + 0.85), 0.5); }
  },
};

export const residenceHalls: Record<string, FacadeBuilder> = Object.fromEntries(
  Object.entries(HALLS).map(([id, hall]) => [id, (context: FacadeContext) => build(context, hall)]));
