import type * as THREE from 'three';
import type { FacadeContext, FacadeEdge, PlanPoint } from '../facadeKit';
import { edgesOf, orientRing } from '../facadeKit';
import { groundAsl, offsetRing, ribbon, Site, windows } from './kit';
import type { Opening } from './kit';

/** Main door of a building: world plan point on the wall line. */
export interface Door { x: number; z: number; width: number; height: number; cols?: number; frame?: THREE.Material; canopy?: THREE.Material }

export interface Block {
  ring: readonly PlanPoint[];
  /** Floor levels above sea level. */
  floors: readonly number[];
  top: number;
  wall: THREE.Material;
  windows: 'ribbon' | 'punched' | 'none';
  frame: THREE.Material;
  sill?: number; head?: number; pitch?: number; width?: number; end?: number; cols?: number; panes?: number;
  /** Shorter walls than this stay blank. */
  shortest?: number;
  glass?: THREE.Material;
  depth?: number;
  roof: THREE.Material;
  /** Overhanging flat roof instead of a parapet. */
  eave?: { out: number; thick: number; fascia: THREE.Material; soffit?: THREE.Material };
  parapet?: number;
  coping?: THREE.Material;
  /** Projecting spandrel at every floor and the roof. */
  band?: { material: THREE.Material; out: number; below: number; above: number };
  /** Vertical members every `pitch` metres. */
  posts?: { material: THREE.Material; pitch: number; size: number; out?: number };
  doors?: readonly Door[];
  /** Extra openings, or a replacement when it returns an array. */
  edge?: (edge: FacadeEdge, usual: Opening[]) => Opening[];
  y0?: number;
}

/** Site, surveyed footprint in world plan metres, and the wall point behind the building's first portal. */
export function own(context: FacadeContext) {
  const { spec, origin } = context, site = Site.facade(context);
  const ring = context.rings[0].map(([x, z]): PlanPoint => [x + origin.x, z + origin.z]);
  const turn = spec.rotationDeg * Math.PI / 180, [lx, , lz] = spec.doorPortals[0]?.localOffset ?? [0, 0, 0];
  const door = { x: origin.x + lx * Math.cos(turn) + lz * Math.sin(turn), z: origin.z - lx * Math.sin(turn) + lz * Math.cos(turn) };
  return { site, ring, door };
}

/** A storeyed mass: real openings, floor bands, posts, roof and doors. */
export function block(site: Site, b: Block) {
  const ring = orientRing(b.ring), sill = b.sill ?? 0.95, head = b.head ?? 2.75;
  const doors = (b.doors ?? []).map((door) => ({ door, ...nearestEdge(ring, door.x, door.z) }));
  site.walls(ring, b.top, b.wall, (edge) => {
    let holes: Opening[] = [];
    if (b.windows !== 'none' && edge.length >= (b.shortest ?? 2.2)) {
      for (const floor of b.floors) holes.push(...b.windows === 'ribbon'
        ? ribbon(edge, floor + sill, floor + head, b.frame, b.pitch ?? 1.5, b.end ?? 0.6)
        : windows(edge, { rows: [[floor + sill, floor + head]], pitch: b.pitch ?? 3, width: b.width ?? 1.6, end: b.end, cols: b.cols ?? 1, panes: b.panes, frame: b.frame }));
    }
    if (b.edge) holes = b.edge(edge, holes);
    for (const { door, index, u } of doors) if (index === edge.index) {
      const foot = Math.max(groundAsl(door.x + edge.normal[0] * 0.5, door.z + edge.normal[1] * 0.5), b.y0 ?? -Infinity) + 0.04;
      const hole: Opening = { u0: Math.max(0.1, u - door.width / 2), u1: Math.min(edge.length - 0.1, u + door.width / 2), y0: foot, y1: foot + door.height, cols: door.cols ?? 2, frame: door.frame ?? b.frame, door: true };
      // Windows keep whatever is left of them either side of the door.
      holes = holes.flatMap((h) => h.y0 >= hole.y1 + 0.05 || h.y1 <= hole.y0 || h.u1 <= hole.u0 || h.u0 >= hole.u1 ? [h]
        : [{ ...h, u1: hole.u0 - 0.2 }, { ...h, u0: hole.u1 + 0.2 }].filter((part) => part.u1 - part.u0 > 0.7)
          .map((part) => ({ ...part, cols: Math.max(1, Math.round((h.cols ?? 1) * (part.u1 - part.u0) / (h.u1 - h.u0))) })));
      holes.push(hole);
      if (door.canopy) site.onEdge(door.canopy, edge, hole.u0 - 0.5, hole.u1 + 0.5, hole.y1 + 0.2, hole.y1 + 0.38, 0, 1.6);
      site.onEdge(site.tone(0xb9b2a4), edge, hole.u0 - 0.6, hole.u1 + 0.6, foot - 0.7, foot, 0, 1.5);
    }
    return holes;
  }, { depth: b.depth ?? 0.28, glass: b.glass ?? site.glazing(), y0: b.y0 });
  if (b.eave) {
    site.prism(b.eave.fascia, offsetRing(ring, b.eave.out), b.top, b.top + b.eave.thick);
    site.prism(b.roof, offsetRing(ring, b.eave.out - 0.12), b.top + b.eave.thick - 0.02, b.top + b.eave.thick + 0.05);
    if (b.eave.soffit) site.prism(b.eave.soffit, offsetRing(ring, b.eave.out - 0.15), b.top - 0.06, b.top);
  } else site.flatRoof(ring, b.top - 0.05, b.roof, b.wall, b.parapet ?? 0.55, b.coping);
  if (b.band) for (const y of [...b.floors.slice(1), b.top]) site.band(b.band.material, ring, y - b.band.below, y + (y === b.top ? (b.parapet ?? 0.55) : b.band.above), 0, b.band.out);
  if (b.posts) for (const edge of edgesOf(ring)) {
    const n = Math.max(1, Math.round(edge.length / b.posts.pitch)), foot = b.y0 ?? Math.min(groundAsl(...edge.a), groundAsl(...edge.b)) - 0.5;
    for (let i = 0; i <= n; i++) {
      const u = edge.length * i / n;
      site.onEdge(b.posts.material, edge, u - b.posts.size / 2, u + b.posts.size / 2, foot, b.top, b.posts.out ?? 0, b.posts.size);
    }
  }
}

function nearestEdge(ring: readonly PlanPoint[], x: number, z: number) {
  let best = { index: 0, u: 0, distance: Infinity };
  for (const edge of edgesOf(ring)) {
    const u = Math.min(edge.length, Math.max(0, (x - edge.a[0]) * edge.dir[0] + (z - edge.a[1]) * edge.dir[1]));
    const distance = Math.hypot(edge.a[0] + edge.dir[0] * u - x, edge.a[1] + edge.dir[1] * u - z);
    if (distance < best.distance) best = { index: edge.index, u, distance };
  }
  return best;
}

/** Roof plant: grey boxes at the given plan points. */
export function plant(site: Site, y: number, units: readonly (readonly [x: number, z: number, w: number, d: number, h: number])[], yaw = 0) {
  const metal = site.m.plain(0xb9bcb8, 0.65, 0.15);
  for (const [x, z, w, d, h] of units) site.box(metal, x, z, y, y + h, w, d, yaw);
}

/** Tilted photovoltaic rows inside a rectangle. */
export function solar(site: Site, x0: number, z0: number, x1: number, z1: number, y: number) {
  const panel = site.m.plain(0x1c2a44, 0.3, 0.3), leg = site.m.plain(0x9aa0a2, 0.6, 0.2);
  for (let z = z0 + 0.8; z < z1 - 0.4; z += 1.7) {
    site.beam(panel, [(x0 + x1) / 2, y + 0.55, z - 0.62], [(x0 + x1) / 2, y + 0.25, z + 0.62], x1 - x0, 0.05);
    for (const x of [x0 + 0.3, x1 - 0.3]) site.box(leg, x, z - 0.5, y, y + 0.5, 0.06, 0.06);
  }
}
