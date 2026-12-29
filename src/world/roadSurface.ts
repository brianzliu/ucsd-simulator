import * as THREE from 'three';
import { makeSurfaceProcedural, SURFACE_TEXTURE_MEAN } from '../engine/proceduralSurface';
import type { ColliderBox, PathSpec } from '../types/world';
import { geoToWorld } from './projection';
import { roadNetwork, type Road, type RoadNetwork, type Station } from './roadNetwork';
import { insideFill, roadFills, type RoadFill } from './roadIslands';
import { sampleElevation } from './terrain';

/**
 * Draws the graded roads of `roadNetwork.ts`: carriageway, kerbs and bridge decks, one mesh
 * per road. Lane lines, stop bars and the concrete/asphalt split are drawn by the shader from per-vertex road
 * coordinates, so they stay sharp and cost no geometry.
 */

/** The carriageway sits this far over the ground that players and vehicles stand on. */
const LIFT = 0.02;
/** A side street dips under the road it joins, so the two never fight for the same depth. */
const UNDER_HOST = 0.05;
const ROW_SPACING = 4.6;
const COLUMN_WIDTH = 3.4;
const KERB_WIDTH = 0.18;
const KERB_HEIGHT = 0.11;
/** Markings stop this far before the edge of the crossing road. */
const JUNCTION_SETBACK = 3.2;
const DECK_DEPTH = 1.1;
/** A verge that falls more than this within a metre of the kerb is held by a retaining wall. */
const WALL_DROP = 0.5;
const WALL_WIDTH = 0.28;

/** Material codes carried by `aKind.w`. */
const ASPHALT = 0, CONCRETE = 1, KERB = 2;
/** Centre line codes carried by `aKind.x`. */
const NO_LINE = 0, DOUBLE_YELLOW = 1, DASHED_LANES = 2, CYCLE_TRACK = 3;
/** Two-way streets whose edge lines are painted elsewhere, with a double or a broken middle line. */
const PLAIN_EDGES = 4, PLAIN_EDGES_BROKEN = 5;

const markedClasses = new Set(['primary', 'secondary', 'tertiary', 'unclassified']);

function layoutOf({ road, widthMeters }: PathSpec, closed: boolean): { line: number; lanes: number; bikes: number } {
  const type = road?.class ?? '', oneWay = Boolean(road?.oneWay);
  const usual = Math.max(1, Math.round(widthMeters / 3.6));
  const lanes = Math.min(road?.lanes ?? usual, usual);
  // Residential streets and roundabouts have no lane lines.
  if (closed || !markedClasses.has(type)) return { line: NO_LINE, lanes: 1, bikes: 0 };
  if (road?.cycleTrack) return { line: CYCLE_TRACK, lanes: 2, bikes: road.cycleTrack };
  if (road?.bikeLanes) return { line: PLAIN_EDGES, lanes, bikes: road.bikeLanes };
  const bikes = type !== 'unclassified' && widthMeters / 2 - 1.7 >= (oneWay ? lanes * 3 / 2 : 3.1) ? 1.7 : 0;
  return { line: oneWay ? DASHED_LANES : widthMeters >= 6.5 ? DOUBLE_YELLOW : NO_LINE, lanes, bikes };
}

export function createRoadMaterial(): THREE.MeshStandardMaterial {
  const material = makeSurfaceProcedural(new THREE.MeshStandardMaterial({ roughness: 0.92 }), 'asphalt', SURFACE_TEXTURE_MEAN.asphaltWalk);
  const asphalt = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    asphalt.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aRoad; attribute vec4 aKind; attribute vec2 aStop;
        varying vec4 vRoad; varying vec4 vKind; varying vec2 vStop;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoad = aRoad; vKind = aKind; vStop = aStop;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        // vRoad: metres right of the centre, metres along, half width, metres to the nearest junction.
        // vKind: line layout, lanes, bike lane or cycle track width, material. vStop: junction ahead (1) or behind (-1), draws a stop bar.
        varying vec4 vRoad; varying vec4 vKind; varying vec2 vStop;
        // Coverage of a painted band, kept from shimmering when it is thinner than a pixel.
        float roadBand(float offset, float halfWidth, float pixel) {
          float soft = max(pixel, 0.004);
          return clamp((halfWidth - abs(offset)) / soft + 0.5, 0.0, 1.0) * min(1.0, 2.0 * halfWidth / soft + 0.15);
        }`)
      .replace('#include <roughnessmap_fragment>', `{
          float kind = floor(vKind.w + 0.5);
          if (kind > 0.5) {
            vec3 slab = kind > 1.5 ? vec3(0.44, 0.42, 0.38) : vec3(0.36, 0.35, 0.32);
            vec2 slabAt = psProject(vPsWorld, abs(vPsNormal));
            diffuseColor.rgb = psHard(slab, slabAt, dFdx(slabAt), dFdy(slabAt), length(vViewPosition));
            if (kind < 1.5) {
              float joint = abs(fract(vRoad.y / 4.6) - 0.5) * 4.6;
              diffuseColor.rgb *= 1.0 - 0.35 * roadBand(joint, 0.012, fwidth(vRoad.y));
            }
          }
          if (kind < 1.5) {
            float side = vRoad.x, half_ = vRoad.z, lanes = floor(vKind.y + 0.5), line = floor(vKind.x + 0.5);
            bool plainEdges = line > 3.5, broken = line > 4.5;
            if (plainEdges) line = 1.0;
            // Tyre paths polish each lane; oil darkens its middle.
            bool track = line > 2.5;
            float laneWidth = track ? half_ - vKind.z * 0.5 : max(2.6, 2.0 * (half_ - vKind.z) / max(1.0, lanes));
            float inLane = abs(fract((side + half_ - vKind.z) / laneWidth) - 0.5) * laneWidth;
            float wheel = exp(-pow((inLane - 0.85) / 0.28, 2.0));
            diffuseColor.rgb *= 1.0 + (line > 0.5 ? 0.07 : 0.03) * wheel - 0.05 * exp(-pow(inLane / 0.35, 2.0));
            float px = fwidth(side), open = smoothstep(0.0, 0.25, vRoad.w);
            float white = 0.0, yellow = 0.0;
            if (line > 0.5) {
              float dash = step(fract(vRoad.y / 12.0), 0.3);
              if (track) {
                // Cars share the right side of a painted buffer, bicycles the left.
                float mid = side - vKind.z * 0.5, gap = side + half_ - vKind.z;
                yellow = max(roadBand(mid - 0.12, 0.055, px), roadBand(mid + 0.12, 0.055, px));
                yellow = max(yellow, roadBand(gap + vKind.z * 0.5, 0.05, px) * step(fract(vRoad.y / 4.0), 0.3));
                white = max(roadBand(gap, 0.06, px), roadBand(gap - 0.5, 0.06, px));
              } else if (line < 1.5) {
                yellow = broken ? roadBand(side, 0.06, px) * dash : max(roadBand(side - 0.12, 0.055, px), roadBand(side + 0.12, 0.055, px));
                if (lanes > 3.5) white = roadBand(abs(side) - (half_ - vKind.z) * 0.5, 0.055, px) * dash;
              } else if (lanes > 1.5) {
                float at = (side + half_ - vKind.z) / laneWidth, k = floor(at + 0.5);
                if (k > 0.5 && k < lanes - 0.5) white = roadBand((at - k) * laneWidth, 0.055, px) * dash;
              }
              if (vKind.z > 0.5 && !track && !plainEdges) {
                float edge = line > 1.5 ? side - (half_ - vKind.z) : abs(side) - (half_ - vKind.z);
                white = max(white, roadBand(edge, 0.075, px));
              }
              if (line > 1.5 && !track) yellow = max(yellow, roadBand(side + half_ - 0.35, 0.055, px));
            }
            white *= open; yellow *= open;
            // Stop bar across the lanes that face the junction.
            float bar = roadBand(vRoad.w - 0.7, 0.2, fwidth(vRoad.w)) * step(0.5, vStop.x) * step(abs(side), half_ - 0.3);
            bar *= track ? step(0.25, (side - vKind.z * 0.5) * vStop.y) * step(0.6, side + half_ - vKind.z) : line > 1.5 ? step(0.0, vStop.y) : step(0.25, side * vStop.y);
            white = max(white, bar);
            float worn = 0.72 + 0.28 * smoothstep(0.3, 0.6, psNoise(vPsWorld.xz * 5.0));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.61, 0.57), white * worn);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.37, 0.045), yellow * worn);
          }
        }
        #include <roughnessmap_fragment>`);
  };
  material.customProgramCacheKey = () => 'campus-road-surface';
  material.name = 'campus_road';
  return material;
}

class WalkIndex {
  private readonly cells = new Map<number, Array<[number, number, number, number, number]>>();
  constructor(paths: readonly PathSpec[]) {
    for (const path of paths) {
      if (path.road || path.isElevatedTrack || path.surface === 'boardwalk') continue;
      const line = path.points.map((p) => geoToWorld(p, 0)), half = path.widthMeters / 2;
      for (let i = 1; i < line.length; i++) {
        const a = line[i - 1], b = line[i];
        for (let cx = Math.floor((Math.min(a.x, b.x) - half) / 16); cx <= Math.floor((Math.max(a.x, b.x) + half) / 16); cx++) {
          for (let cz = Math.floor((Math.min(a.z, b.z) - half) / 16); cz <= Math.floor((Math.max(a.z, b.z) + half) / 16); cz++) {
            const key = cx * 4096 + cz, cell = this.cells.get(key);
            if (cell) cell.push([a.x, a.z, b.x, b.z, half]); else this.cells.set(key, [[a.x, a.z, b.x, b.z, half]]);
          }
        }
      }
    }
  }
  /** Whether a walk crosses the road's edge here; one that runs along the edge leaves the kerb standing. */
  crosses(x: number, z: number, tx: number, tz: number): boolean {
    return (this.cells.get(Math.floor(x / 16) * 4096 + Math.floor(z / 16)) ?? []).some(([ax, az, bx, bz, half]) => {
      const dx = bx - ax, dz = bz - az;
      if (Math.abs(dx * tx + dz * tz) > 0.8 * Math.hypot(dx, dz)) return false;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(x - ax - t * dx, z - az - t * dz) < half + 0.1;
    });
  }
}

/** Depth of a point inside another road's pavement; negative outside every one. */
function depthInOthers(network: RoadNetwork, road: Road, x: number, z: number, y: number, only?: (other: Road) => boolean): number {
  let depth = -Infinity;
  for (const { road: other, station, distance, along } of network.near(x, z, 16)) {
    if (other === road || only && !only(other) || Math.abs(station.y - y) > 2.2) continue;
    const beyond = !other.closed && (station === other.stations[0] && along < -0.6 || station === other.stations[other.stations.length - 1] && along > 0.6);
    if (beyond) continue;
    const aside = (z - station.z) * station.tx - (x - station.x) * station.tz;
    depth = Math.max(depth, (aside < 0 ? station.left : station.right) - distance);
  }
  return depth;
}

interface Junctions { mark: number[]; ahead: number[]; stop: number[] }

/** For every station: metres to the nearest crossing road's edge, which way it lies, and whether traffic stops there. */
function findJunctions(network: RoadNetwork, road: Road): Junctions {
  const { stations } = road;
  const last = stations.length - 1;
  const crossed = stations.map((p) => {
    let kind = 0;
    for (const { road: other, station, distance } of network.near(p.x, p.z, 16)) {
      if (other === road || Math.abs(station.y - p.y) > 2.2 || distance > station.left && distance > station.right) continue;
      const parallel = Math.abs(station.tx * p.tx + station.tz * p.tz) > 0.8;
      if (parallel) {
        const otherEnd = station === other.stations[0] || station === other.stations[other.stations.length - 1];
        // One street stored in two pieces runs straight on; merging carriageways drop the lesser road's lines.
        if (other.order > road.order || otherEnd || p.s < 6 || stations[last].s - p.s < 6) continue;
        kind = Math.max(kind, 1);
      } else if (other.rank > 1 || road.rank <= 2) kind = Math.max(kind, other.order < road.order ? 2 : 1);
    }
    return kind;
  });
  const mark = stations.map(() => 99), ahead = stations.map(() => 0), stop = stations.map(() => 0);
  const sweep = (from: number, to: number, step: 1 | -1) => {
    let edge = -1;
    for (let i = from; i !== to + step; i += step) {
      if (crossed[i]) edge = i;
      if (edge < 0) continue;
      const gap = crossed[i] ? -JUNCTION_SETBACK : Math.abs(stations[i].s - stations[edge].s) - JUNCTION_SETBACK;
      if (gap >= mark[i]) continue;
      mark[i] = gap; ahead[i] = -step; stop[i] = crossed[edge] === 2 ? 1 : 0;
    }
  };
  sweep(0, last, 1);
  sweep(last, 0, -1);
  // Scraps of line between two close junctions read as litter.
  for (let i = 0; i <= last; i++) {
    if (mark[i] <= 0) continue;
    let j = i;
    while (j < last && mark[j + 1] > 0) j++;
    if (i > 0 && j < last && stations[j].s - stations[i].s < 9) mark.fill(-1, i, j + 1);
    i = j;
  }
  return { mark, ahead, stop };
}

class RoadMesh {
  readonly position: number[] = [];
  readonly road: number[] = [];
  readonly kind: number[] = [];
  readonly stop: number[] = [];
  readonly index: number[] = [];
  get count() { return this.position.length / 3; }
  vertex(x: number, y: number, z: number, road: number[], kind: number[], stop: number[]): number {
    this.position.push(x, y, z); this.road.push(...road); this.kind.push(...kind); this.stop.push(...stop);
    return this.count - 1;
  }
  /** Joins two rows of vertices; `up` winding when columns run left to right and rows run forwards. */
  strip(a: number, b: number, columns: number): void {
    for (let j = 0; j + 1 < columns; j++) this.index.push(a + j, a + j + 1, b + j, a + j + 1, b + j + 1, b + j);
  }
  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('aRoad', new THREE.Float32BufferAttribute(this.road, 4));
    geometry.setAttribute('aKind', new THREE.Float32BufferAttribute(this.kind, 4));
    geometry.setAttribute('aStop', new THREE.Float32BufferAttribute(this.stop, 2));
    geometry.setIndex(this.index);
    geometry.computeVertexNormals();
    return geometry;
  }
}

interface Row extends Station { mark: number; ahead: number; stop: number; kerbLeft: boolean; kerbRight: boolean }

const turnBetween = (a: Station, b: Station) => Math.abs(Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz));

function chooseRows(network: RoadNetwork, road: Road, walks: WalkIndex, fills: readonly RoadFill[]): Row[] {
  const { stations, half } = road;
  const { mark, ahead, stop } = findJunctions(network, road);
  const kerbAt = (p: Station, side: 1 | -1) => {
    if (p.bridge) return false;
    const reach = (side < 0 ? p.left : p.right) + 0.12;
    const x = p.x - p.tz * reach * side, z = p.z + p.tx * reach * side;
    if (fills.some((fill) => insideFill(fill, x, z))) return false;
    // A hairpin or a street that forks from itself can also meet its own other leg.
    const own = network.near(x, z, 16).find((hit) => hit.road === road);
    if (own && Math.abs(own.station.s - p.s) > 8 && !(road.closed && Math.abs(own.station.s - p.s) > stations[stations.length - 1].s - 8) &&
      own.distance < Math.min(own.station.left, own.station.right)) return false;
    return depthInOthers(network, road, x, z, p.y) < -0.05 && !walks.crosses(x, z, p.tx, p.tz);
  };
  const all: Row[] = stations.map((p, i) => ({ ...p, mark: mark[i], ahead: ahead[i], stop: stop[i],
    kerbLeft: kerbAt(p, -1), kerbRight: kerbAt(p, 1) }));
  const rows: Row[] = [];
  const flared = (p: Station) => p.left > half + 0.02 || p.right > half + 0.02;
  all.forEach((p, i) => {
    const previous = rows[rows.length - 1], next = all[i + 1];
    if (!previous || !next || p.s - previous.s >= ROW_SPACING - 0.8 || turnBetween(previous, next) > 0.07 || flared(p) || flared(next) ||
      p.bridge !== next.bridge || p.bridge !== all[i - 1].bridge ||
      p.kerbLeft !== next.kerbLeft || p.kerbRight !== next.kerbRight || p.kerbLeft !== all[i - 1].kerbLeft || p.kerbRight !== all[i - 1].kerbRight ||
      p.mark < 2.2 && p.mark > -2.6 || p.ahead !== next.ahead) rows.push(p);
  });
  // Lap open ends over the piece of road they continue into, so no wedge opens between them.
  if (!road.closed) {
    for (const [end, way] of [[rows[0], -1], [rows[rows.length - 1], 1]] as const) {
      if (depthInOthers(network, road, end.x, end.z, end.y) < 0) continue;
      end.x += end.tx * 0.5 * way;
      end.z += end.tz * 0.5 * way;
    }
  }
  return rows;
}

/** Lays one road into a mesh and returns its bridge colliders. */
function layRoad(network: RoadNetwork, road: Road, walks: WalkIndex, fills: readonly RoadFill[]): { geometry: THREE.BufferGeometry; colliders: ColliderBox[] } {
  const { half, spec } = road;
  const { line, lanes, bikes } = layoutOf(spec, road.closed);
  const rows = chooseRows(network, road, walks, fills);
  const mesh = new RoadMesh();
  const colliders: ColliderBox[] = [];
  const columns = Math.max(2, Math.ceil(half * 2 / COLUMN_WIDTH));
  const isHost = (other: Road) => other.order < road.order;
  // The lapped end of a street dips across its whole width, so the seam with the next piece is straight.
  const lapped = new Set([rows[0], rows[rows.length - 1]].filter((row) =>
    !road.closed && depthInOthers(network, road, row.x, row.z, row.y, isHost) > 0.2));
  const surface = (row: Row, x: number, z: number, aside: number) => {
    const deck = row.y + row.fall * Math.max(-half, Math.min(half, aside)) + LIFT;
    if (row.bridge) return deck;
    const under = lapped.has(row) || depthInOthers(network, road, x, z, row.y, isHost) > 0.05;
    const ground = sampleElevation(x, z);
    // The end of an approach laps onto its bridge, where the ground has already dropped away.
    return ground < row.y - 0.8 ? deck : ground + (under ? LIFT - UNDER_HOST : LIFT);
  };

  /** Points at a sideways offset per row; on the inside of a tight bend they wait instead of doubling back. */
  const rail = (offset: (row: Row) => number): Array<[number, number, number]> => {
    const out: Array<[number, number, number]> = [];
    rows.forEach((row, i) => {
      const u = offset(row);
      let x = row.x - row.tz * u, z = row.z + row.tx * u;
      const before = out[i - 1], last = rows[i - 1];
      if (before && Math.min((x - before[0]) * row.tx + (z - before[1]) * row.tz, (x - before[0]) * last.tx + (z - before[1]) * last.tz) < 0) [x, z] = before;
      out.push([x, z, u]);
    });
    return out;
  };

  const base = spec.road?.concrete ? CONCRETE : ASPHALT;
  const attributes = (row: Row, u: number): [number[], number[], number[]] =>
    [[u, row.s, half, row.mark], [line === PLAIN_EDGES && row.s < (spec.road?.brokenCentreTo ?? 0) ? PLAIN_EDGES_BROKEN : line, lanes, bikes, base], [row.stop, row.ahead]];

  // Carriageway: fixed columns across the road, plus an outer strip on each side for the corner flares.
  const rails = Array.from({ length: columns + 1 }, (_, j) => rail(() => (j / columns * 2 - 1) * half));
  const starts = rows.map((row, i) => {
    const first = mesh.count;
    for (const points of rails) {
      const [x, z, u] = points[i];
      mesh.vertex(x, surface(row, x, z, u), z, ...attributes(row, u));
    }
    return first;
  });
  for (let i = 1; i < rows.length; i++) mesh.strip(starts[i - 1], starts[i], columns + 1);
  for (const side of [-1, 1] as const) {
    const width = (row: Row) => side < 0 ? row.left : row.right;
    const across = [0, 0.5, 1].map((t) => rail((row) => side * (half + (width(row) - half) * t)));
    if (side < 0) across.reverse();
    const at: number[] = [];
    rows.forEach((row, i) => {
      if (![rows[i - 1], row, rows[i + 1]].some((r) => r && width(r) > half + 0.02)) { at.push(-1); return; }
      at.push(mesh.count);
      for (const [x, z, u] of across.map((points) => points[i])) {
        // Flared corners carry no lines.
        mesh.vertex(x, surface(row, x, z, u), z, [Math.sign(u) * Math.min(Math.abs(u), half), row.s, half, Math.min(row.mark, -1)], [NO_LINE, 1, 0, base], [0, 0]);
      }
    });
    for (let i = 1; i < rows.length; i++) if (at[i - 1] >= 0 && at[i] >= 0) mesh.strip(at[i - 1], at[i], 3);

    // Kerb: inner face, top and buried outer face, in runs that stop where walks or roads cross.
    const present = (i: number) => rows[i] && !rows[i].bridge && (side < 0 ? rows[i].kerbLeft : rows[i].kerbRight);
    const lip = rail((row) => side * width(row)), back = rail((row) => side * (width(row) + KERB_WIDTH));
    const section = (x: number, z: number, bx: number, bz: number, s: number, height: number) => {
      const y = sampleElevation(x, z) + LIFT, top = y + height, first = mesh.count;
      const profile: Array<[number, number, number]> = [[x, Math.min(top, y - 0.06), z], [x, top, z], [x, top, z], [bx, top, bz], [bx, top, bz], [bx, y - 0.4, bz]];
      if (side < 0) profile.reverse();
      for (const [px, py, pz] of profile) mesh.vertex(px, py, pz, [0, s, half, -1], [NO_LINE, 1, 0, KERB], [0, 0]);
      return first;
    };
    for (let i = 0; i < rows.length; i++) {
      if (!present(i)) continue;
      let j = i;
      while (present(j + 1)) j++;
      const run: number[] = [];
      // Each end drops into the ground within half a metre.
      const cap = (k: number, way: -1 | 1) => {
        const next = lip[k + way] ?? lip[k];
        const gap = Math.hypot(next[0] - lip[k][0], next[1] - lip[k][1]);
        if (gap < 0.05) return;
        const t = Math.min(0.5, gap) / gap, dx = (next[0] - lip[k][0]) * t, dz = (next[1] - lip[k][1]) * t;
        run.push(section(lip[k][0] + dx, lip[k][1] + dz, back[k][0] + dx, back[k][1] + dz, rows[k].s, -0.08));
      };
      cap(i, -1);
      for (let k = i; k <= j; k++) run.push(section(lip[k][0], lip[k][1], back[k][0], back[k][1], rows[k].s, KERB_HEIGHT));
      cap(j, 1);
      for (let k = 1; k < run.length; k++) for (const face of [0, 2, 4]) mesh.strip(run[k - 1] + face, run[k] + face, 2);
      i = j;
    }

    // Retaining wall behind the kerb where the bank drops straight away from the road.
    const drops = rows.map((row, i) => {
      if (!present(i)) return { drop: 0, foot: 0 };
      const at = (out: number) => {
        const u = side * (width(row) + KERB_WIDTH + WALL_WIDTH + out);
        return sampleElevation(row.x - row.tz * u, row.z + row.tx * u);
      };
      const foot = Math.min(at(0), at(0.5), at(0.9));
      return { drop: sampleElevation(lip[i][0], lip[i][1]) - foot, foot };
    });
    const inner = rail((row) => side * (width(row) + KERB_WIDTH - 0.02)), outer = rail((row) => side * (width(row) + KERB_WIDTH + WALL_WIDTH));
    const held = (i: number) => present(i) && [i - 1, i, i + 1].some((k) => drops[k]?.drop > WALL_DROP);
    let before = -1;
    rows.forEach((row, i) => {
      if (!held(i)) { before = -1; return; }
      const [ax, az] = inner[i], [bx, bz] = outer[i], road = sampleElevation(lip[i][0], lip[i][1]) + LIFT;
      const top = road + KERB_HEIGHT + Math.min(0.14, Math.max(0, drops[i].drop - WALL_DROP) * 0.2), foot = Math.min(drops[i].foot, road) - 0.35;
      const profile: Array<[number, number, number]> = [[ax, road - 0.1, az], [ax, top, az], [ax, top, az], [bx, top, bz], [bx, top, bz], [bx, foot, bz]];
      if (side < 0) profile.reverse();
      const first = mesh.count;
      for (const [px, py, pz] of profile) mesh.vertex(px, py, pz, [0, row.s, half, -1], [NO_LINE, 1, 0, KERB], [0, 0]);
      if (before >= 0) for (const face of [0, 2, 4]) mesh.strip(before + face, first + face, 2);
      before = first;
    });
  }

  // Bridges: slab edges, soffit, parapets and piers, with sloped colliders for the deck.
  for (let i = 0; i < rows.length; i++) {
    if (!rows[i].bridge) continue;
    let j = i;
    while (j + 1 < rows.length && rows[j + 1].bridge) j++;
    // One row of approach at each end, where the bank already falls away.
    if (j > i) layBridge(mesh, rows.slice(Math.max(0, i - 1), j + 2), road, colliders);
    i = j;
  }
  return { geometry: mesh.build(), colliders };
}

function layBridge(mesh: RoadMesh, rows: Row[], { half, id, deckLeft, deckRight }: Road, colliders: ColliderBox[]): void {
  const west = -deckLeft, east = deckRight, wall = 0.45;
  // Cross-section, clockwise seen along the road: left parapet, slab, right parapet.
  const outline: Array<[number, number]> = [[-half, 0.01], [west + wall, 0.01], [west + wall, 0.9], [west, 0.9], [west, -DECK_DEPTH],
    [east, -DECK_DEPTH], [east, 0.9], [east - wall, 0.9], [east - wall, 0.01], [half, 0.01]];
  for (let k = 0; k + 1 < outline.length; k++) {
    let previous = -1;
    for (const row of rows) {
      const first = mesh.count;
      for (const [u, dy] of [outline[k], outline[k + 1]]) {
        const y = row.y + row.fall * Math.max(-half, Math.min(half, u)) + dy;
        mesh.vertex(row.x - row.tz * u, y, row.z + row.tx * u, [0, row.s, half, -1], [NO_LINE, 1, 0, KERB], [0, 0]);
      }
      // Reversed winding: this loop is walked from the deck outwards and under.
      if (previous >= 0) mesh.index.push(previous, first, previous + 1, previous + 1, first, first + 1);
      previous = first;
    }
  }
  let since = 0;
  for (let k = 1; k < rows.length; k++) {
    const a = rows[k - 1], b = rows[k], length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const cx = (a.x + b.x) / 2, cz = (a.z + b.z) / 2, y = (a.y + b.y) / 2, rotY = Math.atan2(b.x - a.x, b.z - a.z);
    const middle = (west + east) / 2;
    colliders.push({ id: `road_bridge_${id}_${k}`, cx: cx - a.tz * middle, cy: y + LIFT - DECK_DEPTH / 2, cz: cz + a.tx * middle, halfW: (east - west) / 2, halfH: DECK_DEPTH / 2, halfD: length / 2 + 0.1,
      rotY, walkableTop: true, rampSlopeZ: (b.y - a.y) / length, tag: 'road_bridge' });
    for (const side of [-1, 1]) {
      const u = side < 0 ? west + wall / 2 : east - wall / 2;
      colliders.push({ id: `road_bridge_rail_${id}_${k}_${side}`, cx: cx - a.tz * u, cy: y + 0.4, cz: cz + a.tx * u, halfW: 0.22, halfH: 0.6, halfD: length / 2,
        rotY, walkableTop: false, tag: 'road_bridge' });
    }
    since += length;
    const ground = sampleElevation(b.x, b.z);
    if (since < 22 || k > rows.length - 4 || b.y - DECK_DEPTH - ground < 3) continue;
    since = 0;
    const ring: Array<[number, number]> = [[-half * 0.55, -0.7], [half * 0.55, -0.7], [half * 0.55, 0.7], [-half * 0.55, 0.7], [-half * 0.55, -0.7]];
    for (let q = 0; q + 1 < ring.length; q++) {
      const first = mesh.count;
      for (const y1 of [b.y - DECK_DEPTH + 0.05, ground - 1]) {
        for (const [u, v] of [ring[q], ring[q + 1]]) {
          mesh.vertex(b.x - b.tz * u + b.tx * v, y1, b.z + b.tx * u + b.tz * v, [0, 0, half, -1], [NO_LINE, 1, 0, KERB], [0, 0]);
        }
      }
      mesh.index.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
    }
    const height = b.y - DECK_DEPTH - ground;
    colliders.push({ id: `road_bridge_pier_${id}_${k}`, cx: b.x, cy: ground + height / 2, cz: b.z, halfW: half * 0.55, halfH: height / 2, halfD: 0.7,
      rotY: Math.atan2(b.tx, b.tz), walkableTop: false, tag: 'road_bridge' });
  }
}

export interface RoadSurfaces { meshes: Map<string, THREE.Mesh>; colliders: Map<string, ColliderBox[]>; fills?: THREE.Mesh }

/** Lays the island fills, with a kerb where each one leaves a new island edge. */
function layFills(fills: readonly RoadFill[]): THREE.BufferGeometry {
  const mesh = new RoadMesh();
  const plain: [number[], number[]] = [[NO_LINE, 1, 0, ASPHALT], [0, 0]], kerb: [number[], number[]] = [[NO_LINE, 1, 0, KERB], [0, 0]];
  for (const { points } of fills) {
    const first = mesh.count;
    // A little below the carriageways, whose edges lap over it.
    for (const { x, z } of points) mesh.vertex(x, sampleElevation(x, z) + LIFT - 0.02, z, [0, 0, 4, -1], ...plain);
    const outline = points.map((p) => new THREE.Vector2(p.x, p.z));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(outline, [])) {
      const up = (points[b].z - points[a].z) * (points[c].x - points[a].x) - (points[b].x - points[a].x) * (points[c].z - points[a].z) > 0;
      mesh.index.push(first + a, first + (up ? b : c), first + (up ? c : b));
    }
    const turn = Math.sign(THREE.ShapeUtils.area(outline)), n = points.length;
    const section = (i: number) => {
      const p = points[i], before = points[(i + n - 1) % n], after = points[(i + 1) % n];
      const length = Math.hypot(after.x - before.x, after.z - before.z) || 1;
      const ox = (after.z - before.z) / length * turn * KERB_WIDTH, oz = -(after.x - before.x) / length * turn * KERB_WIDTH;
      const y = sampleElevation(p.x, p.z) + LIFT, top = y + KERB_HEIGHT, at = mesh.count;
      const profile: Array<[number, number, number]> = [[p.x, y - 0.06, p.z], [p.x, top, p.z], [p.x, top, p.z], [p.x + ox, top, p.z + oz], [p.x + ox, top, p.z + oz], [p.x + ox, y - 0.4, p.z + oz]];
      if (turn < 0) profile.reverse();
      for (const [x, py, z] of profile) mesh.vertex(x, py, z, [0, 0, 4, -1], ...kerb);
      return at;
    };
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (!points[i].free || !points[j].free) continue;
      const a = section(i), b = section(j);
      for (const face of [0, 2, 4]) mesh.strip(a + face, b + face, 2);
    }
  }
  return mesh.build();
}

/** One mesh per vehicle road, named `path_<id>`. Needs the road network registered by `prepareCampusGround`. */
export function buildRoadSurfaces(paths: readonly PathSpec[], withFills = true): RoadSurfaces {
  const network = roadNetwork();
  const result: RoadSurfaces = { meshes: new Map(), colliders: new Map() };
  if (!network) return result;
  const material = createRoadMaterial();
  const walks = new WalkIndex(paths);
  const fills = withFills ? roadFills(paths) : [];
  if (fills.length) {
    result.fills = new THREE.Mesh(layFills(fills), material);
    result.fills.name = 'road_island_fills';
    result.fills.receiveShadow = true;
  }
  for (const road of network.roads) {
    const { geometry, colliders } = layRoad(network, road, walks, fills);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `path_${road.id}`;
    mesh.receiveShadow = true;
    mesh.castShadow = road.stations.some((p) => p.bridge);
    result.meshes.set(road.id, mesh);
    result.colliders.set(road.id, colliders);
  }
  return result;
}
