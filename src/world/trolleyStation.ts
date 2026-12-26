/**
 * Blue Line stations on the viaduct, from photographs of UC San Diego Central Campus: two side platforms, steel shelters
 * that rise from raked columns at the back towards the track, a picket fence between the rails, a steel stair to each
 * platform and a glass lift. Local +Z runs along the track towards San Ysidro, and -X is that platform.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeSurfaceProcedural } from '../engine/proceduralSurface';
import type { BuildingSpec, ColliderBox } from '../types/world';
import { blueLineTrack, sampleBlueLineRailElevation, TROLLEY_STATIONS } from './blueLineAlignment';
import { DECK_M } from './guideway';
import { geoToWorld } from './projection';
import { createPoolTexture } from './streetLamps';
import { sampleElevation } from './terrain';

/** Platforms sit level with the train floor. */
export const PLATFORM_M = 0.5;
const INNER = 3.6, OUTER = 7.4, MIDDLE = (INNER + OUTER) / 2, WIDTH = OUTER - INNER, SEG = 4;

interface Layout {
  /** Which end of each platform (-1 for the UTC end) carries the main stair. */
  stair: 1 | -1;
  /** Emergency stair at the far end of the San Ysidro platform. */
  escape: boolean;
  /** Side of the lift, or none. */
  lift: 1 | -1;
  /** Paved forecourt below the stairs. */
  plaza: boolean;
}
const LAYOUTS: Record<string, Layout> = {
  trolley_station: { stair: -1, escape: true, lift: -1, plaza: true },
  trolley_station_va: { stair: 1, escape: false, lift: -1, plaza: false },
  trolley_station_health: { stair: 1, escape: false, lift: 1, plaza: false },
};

const colour = new THREE.Color();
/** Boxes, tubes and sheets of one finish, merged into a single mesh per 34 m of platform. */
class Parts {
  private readonly list: THREE.BufferGeometry[] = [];
  add(geometry: THREE.BufferGeometry, hex: number): void {
    const part = geometry.index ? geometry.toNonIndexed() : geometry;
    part.deleteAttribute('uv');
    colour.setHex(hex);
    const count = part.getAttribute('position').count, colours = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colour.toArray(colours, i * 3);
    part.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    this.list.push(part);
  }
  box(w: number, h: number, d: number, x: number, y: number, z: number, hex: number, pitch = 0, roll = 0): void {
    this.add(new THREE.BoxGeometry(w, h, d).rotateZ(roll).rotateX(pitch).translate(x, y, z), hex);
  }
  /** Square bar between two points in a plane across or along the platform. */
  bar(a: readonly number[], b: readonly number[], w: number, h: number, hex: number): void {
    const from = new THREE.Vector3(...a as [number, number, number]), to = new THREE.Vector3(...b as [number, number, number]);
    const geometry = new THREE.BoxGeometry(w, h, from.distanceTo(to));
    const turn = new THREE.Matrix4().lookAt(to, from, new THREE.Vector3(0, 1, 0)).setPosition(from.add(to).multiplyScalar(0.5));
    this.add(geometry.applyMatrix4(turn), hex);
  }
  build(): THREE.BufferGeometry | null { return this.list.length ? mergeGeometries(this.list) : null; }
}

const STEEL = 0x6b5a4e, GALVANISED = 0x9aa0a2, BLACK = 0x1d1f22, PALE = 0xb9b4a8, MESH = 0x2b2e31;

/** Faces of the next-train screens, which `src/game/transit/boards.ts` keeps up to date. */
export const NEXT_TRAIN_SCREENS: Array<{ id: string; station: { x: number; z: number }; north: boolean; x: number; y: number; z: number; yaw: number; width: number; height: number }> = [];

export function buildTrolleyStation(spec: BuildingSpec, baseY: number): {
  group: THREE.Group; colliders: ColliderBox[]; emissiveMaterials: THREE.MeshStandardMaterial[]; animatedCallbacks: Array<(t: number) => void>;
} {
  const station = TROLLEY_STATIONS.find(({ id }) => id === spec.id)!, layout = LAYOUTS[spec.id];
  const HALF = station.platformHalfLength, group = new THREE.Group(), colliders: ColliderBox[] = [], emissiveMaterials: THREE.MeshStandardMaterial[] = [];
  group.name = `landmark_${spec.id}`;
  const at = geoToWorld(spec.coord, baseY), yaw = THREE.MathUtils.degToRad(spec.rotationDeg), cos = Math.cos(yaw), sin = Math.sin(yaw);
  group.position.set(at.x, baseY, at.z);
  for (let i = NEXT_TRAIN_SCREENS.length - 1; i >= 0; i--) if (NEXT_TRAIN_SCREENS[i].id === spec.id) NEXT_TRAIN_SCREENS.splice(i, 1);
  group.rotation.y = yaw;
  const groundAt = (x: number, z: number) => sampleElevation(at.x + x * cos + z * sin, at.z - x * sin + z * cos) - baseY;
  const heights = new Map<number, number>();
  const rail = (z: number): number => {
    const key = Math.round(z * 4);
    let y = heights.get(key);
    if (y === undefined) heights.set(key, y = sampleBlueLineRailElevation(at.x + (key / 4) * sin, at.z + (key / 4) * cos) - baseY);
    return y;
  };
  const top = (z: number) => rail(THREE.MathUtils.clamp(z, -HALF, HALF)) + PLATFORM_M;
  blueLineTrack();
  const solid = (id: string, x: number, y: number, z: number, hw: number, hh: number, hd: number, walkable: boolean, tag?: string) => {
    colliders.push({ id: `${spec.id}_${id}`, cx: at.x + x * cos + z * sin, cy: baseY + y, cz: at.z - x * sin + z * cos, halfW: hw, halfH: hh, halfD: hd, rotY: yaw, walkableTop: walkable, tag });
  };

  const steel = new Parts(), slab = new Parts(), smooth = new Parts(), lamps = new Parts(), glass = new Parts();
  const signs: Array<{ x: number; y: number; z: number; yaw: number; w: number; h: number; lines: readonly string[]; back: string; ink: string; lit?: boolean; align?: CanvasTextAlign }> = [];
  const sign = (x: number, y: number, z: number, turn: number, w: number, h: number, lines: readonly string[], back: string, ink = '#fff', lit = false) =>
    void signs.push({ x, y, z, yaw: turn, w, h, lines, back, ink, lit });
  const pools: THREE.BufferGeometry[] = [];
  const pool = (x: number, z: number) => {
    const sheet = new THREE.PlaneGeometry(WIDTH, 11, 1, 5).rotateX(-Math.PI / 2).translate(x, 0, z), p = sheet.getAttribute('position');
    for (let i = 0; i < p.count; i++) { p.setZ(i, THREE.MathUtils.clamp(p.getZ(i), -HALF, HALF)); p.setY(i, top(p.getZ(i)) + 0.03); }
    pools.push(sheet);
  };

  // ---- Platforms ----
  for (const s of [-1, 1]) {
    for (let z = -HALF; z < HALF; z += SEG) {
      const c = z + SEG / 2, y = top(c), tilt = Math.atan2(top(z + SEG) - top(z), SEG);
      slab.box(WIDTH, 0.55, SEG + 0.02, s * MIDDLE, y - 0.275, c, 0xc9c5ba, -tilt);
      // Edge beam below, set back like the photographs show.
      slab.box(0.5, 0.75, SEG + 0.02, s * (OUTER - 0.55), y - 0.9, c, PALE, -tilt);
      smooth.box(0.62, 0.02, SEG, s * (INNER + 0.31), y + 0.008, c, 0xd9a63c, -tilt);
      smooth.box(0.16, 0.016, SEG, s * (INNER + 0.71), y + 0.006, c, 0x43464a, -tilt);
      for (let row = 0; row < 14; row++) smooth.box(0.5, 0.012, 0.045, s * (INNER + 0.31), y + 0.02 + ((row + 0.5) / 14 - 0.5) * SEG * Math.tan(tilt), z + (row + 0.5) * SEG / 14, 0xe5b955, -tilt);
      smooth.box(WIDTH - 0.8, 0.006, 0.015, s * (MIDDLE + 0.4), top(z) + 0.004, z, 0x75726a);
      solid(`platform_${s < 0 ? 'sy' : 'utc'}_${z}`, s * MIDDLE, y - 0.5, c, WIDTH / 2, 0.5, SEG / 2, true, 'trolley_platform');
    }

    // ---- Shelters ----
    for (const zc of [-19, 5]) {
      const LONG = 21, bays = [-9.4, -3.13, 3.13, 9.4];
      const back = (z: number) => top(z);
      const eave = top(zc) + 3.72, low = top(zc) + 3.02;
      for (const dz of bays) {
        const z = zc + dz, foot = back(z);
        // Raked box column that turns into the roof beam.
        const knee = [s * 6.95, low - 0.06, z], toe = [s * 6.55, foot, z], tip = [s * 3.75, eave - 0.1, z];
        steel.bar(toe, knee, 0.34, 0.26, STEEL);
        steel.bar(knee, tip, 0.2, 0.3, STEEL);
        steel.box(0.7, 0.06, 0.46, s * 6.55, foot + 0.03, z, BLACK);
        solid(`column_${s}_${Math.round(z * 10)}`, s * 6.68, foot + 1.5, z, 0.2, 1.5, 0.16, false);
      }
      const slope = Math.atan2(eave - low, 3.5), roofX = 5.32, roofY = (eave + low) / 2 + 0.16, roofW = 3.72;
      steel.box(roofW, 0.05, LONG, s * roofX, roofY, zc, 0xa9adaf, 0, -s * slope);
      for (let i = 0; i <= LONG / 0.3; i++) steel.box(roofW, 0.045, 0.1, s * roofX, roofY - 0.04, zc - LONG / 2 + i * 0.3, i % 2 ? 0x9b9fa1 : 0xb2b6b8, 0, -s * slope);
      for (const [x, y] of [[3.52, eave + 0.05], [7.12, low + 0.02]]) steel.box(0.1, 0.24, LONG + 0.1, s * x, y, zc, STEEL);
      for (const x of [4.6, 5.9]) steel.box(0.1, 0.14, LONG, s * x, THREE.MathUtils.lerp(eave, low, (x - 3.6) / 3.5) - 0.05, zc, STEEL);
      steel.box(0.09, 3.0, 0.09, s * 7.16, low - 1.5, zc + 9.9, 0x8d745f);
      for (const dz of [-6.2, 0, 6.2]) {
        steel.box(0.16, 0.07, 2.6, s * 5.25, THREE.MathUtils.lerp(eave, low, 0.47) - 0.16, zc + dz, BLACK);
        lamps.box(0.11, 0.02, 2.5, s * 5.25, THREE.MathUtils.lerp(eave, low, 0.47) - 0.2, zc + dz, 0xffffff);
        pool(s * MIDDLE, zc + dz);
      }

      // Hanging name board, read from both ways along the platform and from the train.
      for (const dz of [-7.8, 7.8]) {
        const y = low - 0.42, z = zc + dz;
        for (const off of [-0.7, 0.7]) steel.box(0.03, 0.5, 0.03, s * (5.4 + off), y + 0.42, z, BLACK);
        steel.box(1.9, 0.36, 0.07, s * 5.4, y, z, 0x132f48);
        for (const f of [-1, 1]) sign(s * 5.4, y, z + f * 0.037, f > 0 ? 0 : Math.PI, 1.86, 0.33, [station.name], '#12304b');
      }
      sign(s * 6.86, top(zc) + 2.2, zc, -s * Math.PI / 2, 3.4, 0.46, [station.name], '#12304b');
      steel.box(0.04, 0.5, 3.46, s * 6.89, top(zc) + 2.2, zc, STEEL);

      // Perforated steel seats with arms between the places.
      for (const dz of [-6.3, 0, 6.3]) {
        const z = zc + dz, y = back(z), x = s * 6.75;
        for (const e of [-0.95, 0, 0.95]) {
          steel.box(0.42, 0.05, 0.05, x, y + 0.42, z + e, BLACK);
          steel.box(0.06, 0.42, 0.06, x + s * 0.12, y + 0.21, z + e, BLACK);
          steel.box(0.34, 0.03, 0.04, x - s * 0.02, y + 0.64, z + e, BLACK);
        }
        for (let i = 0; i < 6; i++) steel.box(0.062, 0.03, 2, x - s * 0.18 + s * i * 0.072, y + 0.455, z, MESH);
        for (let i = 0; i < 5; i++) steel.box(0.025, 0.062, 2, x + s * (0.2 + i * 0.014), y + 0.54 + i * 0.075, z, MESH);
        solid(`bench_${s}_${Math.round(z)}`, x, y + 0.22, z, 0.25, 0.24, 1.02, false);
      }
      // Next-train screen.
      const z = zc - 2.4, y = low - 0.5;
      steel.box(0.05, 0.5, 0.05, s * 4.5, y + 0.5, z, BLACK);
      steel.box(1.25, 0.72, 0.12, s * 4.5, y, z, BLACK);
      for (const f of [-1, 1]) {
        const x = s * 4.5, along = z + f * 0.065;
        NEXT_TRAIN_SCREENS.push({ id: spec.id, station: { x: at.x, z: at.z }, north: s > 0, x: at.x + x * cos + along * sin, y: baseY + y, z: at.z - x * sin + along * cos,
          yaw: yaw + (f > 0 ? 0 : Math.PI), width: 1.12, height: 0.68 });
      }
    }

    // ---- Back fence, with the panels of welded mesh seen on the real platform ----
    for (let z = -HALF; z < HALF; z += SEG) {
      const c = z + SEG / 2, landing = s === layout.lift && z === (layout.stair < 0 ? -HALF : HALF - SEG);
      if (landing) continue;
      const y = top(c), x = s * (OUTER - 0.05);
      for (const e of [0.04, SEG / 2]) steel.box(0.07, 1.42, 0.07, x, y + 0.7, z + e, STEEL);
      steel.box(0.07, 0.07, SEG, x, y + 1.4, c, STEEL);
      steel.box(0.05, 0.05, SEG, x, y + 0.12, c, STEEL);
      steel.box(0.06, 0.05, SEG, x - s * 0.09, y + 0.92, c, GALVANISED);
      for (let i = 0; i < 26; i++) steel.box(0.014, 1.24, 0.014, x, y + 0.76, z + (i + 0.5) * SEG / 26, GALVANISED);
      solid(`fence_${s}_${z}`, x, y + 0.7, c, 0.06, 0.72, SEG / 2, false);
    }

    // ---- Lamps, line signs, bins, fare validators ----
    for (const z of [-32, 18.5, 30.5]) {
      const y = top(z);
      steel.box(0.13, 4.5, 0.13, s * 7.12, y + 2.25, z, BLACK);
      steel.box(1.0, 0.09, 0.24, s * 6.7, y + 4.5, z, BLACK);
      lamps.box(0.6, 0.02, 0.18, s * 6.5, y + 4.445, z, 0xffffff);
      pool(s * MIDDLE, z);
    }
    for (const z of [-29.8, 25]) {
      const y = top(z);
      for (const e of [-0.72, 0.72]) steel.box(0.08, 2.35, 0.08, s * 6.98, y + 1.17, z + e, 0x1e5fa8);
      steel.box(0.09, 0.74, 1.6, s * 6.98, y + 1.95, z, 0x1e5fa8);
      sign(s * 6.925, y + 1.95, z, -s * Math.PI / 2, 1.5, 0.66, ['UC San Diego Blue Line', s < 0 ? 'to San Ysidro' : 'to UTC'], '#0d5ba8');
      steel.box(0.09, 0.9, 1.3, s * 6.98, y + 1.02, z, BLACK);
      sign(s * 6.925, y + 1.02, z, -s * Math.PI / 2, 1.18, 0.8, ['San Ysidro', 'Old Town', 'VA Medical Center', 'Central Campus', 'Health La Jolla', 'UTC'], '#eef1f2', '#0d5ba8');
      steel.add(new THREE.CylinderGeometry(0.27, 0.25, 0.95, 14).translate(s * 6.8, y + 0.48, z + 1.7), 0x34424c);
      solid(`bin_${s}_${Math.round(z)}`, s * 6.8, y + 0.48, z + 1.7, 0.27, 0.48, 0.27, false);
    }
  }

  // ---- Between the tracks: kerb and picket fence ----
  for (let z = -HALF + 2; z < HALF - 2; z += 2) {
    const a = rail(z), b = rail(z + 2), tilt = -Math.atan2(b - a, 2), y = (a + b) / 2;
    slab.box(0.42, 0.62, 2.01, 0, y + 0.31 + DECK_M, z + 1, PALE, tilt);
    for (const h of [0.34, 1.12]) steel.box(0.045, 0.045, 2, 0, y + h, z + 1, BLACK, tilt);
    for (let i = 0; i < 15; i++) {
      const t = (i + 0.5) / 15, post = i === 7;
      steel.box(post ? 0.075 : 0.02, post ? 1.15 : 0.96, post ? 0.075 : 0.02, 0, a + (b - a) * t + (post ? 0.76 : 0.74), z + t * 2, BLACK);
    }
    solid(`track_fence_${z}`, 0, y + 0.6, z + 1, 0.2, 0.62, 1, false);
  }
  for (const z of [-HALF, HALF]) {
    const y = rail(z) + 0.05;
    slab.box(INNER * 2, 0.16, 2.6, 0, y - 0.08, z, 0x8f8a80);
    for (const s of [-1, 1]) for (const x of [0.75, 3.35]) smooth.box(0.35, 0.012, 2.5, s * x, y + 0.004, z, 0xd9a63c);
    solid(`crossing_${z < 0 ? 'north' : 'south'}`, 0, y - 0.5, z, INNER, 0.5, 1.3, true, 'trolley_crossing');
  }

  // ---- Stairs ----
  const flight = (x: number, width: number, end: number, name: string) => {
    const start = top(end * HALF), tread = 0.29;
    // The foot follows the ground, so find the run that meets it.
    let steps = 12;
    for (; steps < 110; steps++) if (start - steps * 0.168 <= groundAt(x, end * (HALF + steps * tread))) break;
    const foot = groundAt(x, end * (HALF + steps * tread)), rise = (start - foot) / steps, zEnd = end * (HALF + steps * tread);
    for (let i = 0; i < steps; i++) {
      const z = end * (HALF + (i + 0.5) * tread), y = start - (i + 1) * rise;
      slab.box(width - 0.06, 0.05, tread + 0.02, x, y - 0.025, z, 0xb7b1a5);
      steel.box(width - 0.06, rise, 0.02, x, y + rise / 2 - 0.02, z - end * tread / 2, STEEL);
      steel.box(width - 0.06, 0.012, 0.04, x, y + 0.002, z + end * (tread / 2 - 0.03), 0x55585b);
      solid(`${name}_step_${i}`, x, y - 0.25, z, width / 2, 0.25, tread / 2 + 0.01, true, 'trolley_stair');
    }
    const line = (offset: number, h: number, w: number, d: number, hex: number) =>
      steel.bar([offset, start + h, end * HALF], [offset, foot + h, zEnd], w, d, hex);
    for (const e of [-1, 1]) {
      const edge = x + e * (width / 2);
      line(edge, -0.16, 0.12, 0.42, STEEL);
      line(edge, 1.12, 0.07, 0.07, STEEL);
      line(edge - e * 0.08, 0.92, 0.045, 0.045, GALVANISED);
      for (const h of [0.22, 0.38, 0.54, 0.7, 0.86]) line(edge, h, 0.014, 0.014, GALVANISED);
      const posts = Math.ceil(steps * tread / 1.6);
      for (let i = 0; i <= posts; i++) steel.box(0.07, 1.14, 0.07, edge, THREE.MathUtils.lerp(start, foot, i / posts) + 0.56, THREE.MathUtils.lerp(end * HALF, zEnd, i / posts), STEEL);
    }
    if (width > 2.4) {
      line(x, 0.92, 0.045, 0.045, GALVANISED);
      for (let i = 0; i <= 6; i++) steel.box(0.045, 0.92, 0.045, x, THREE.MathUtils.lerp(start, foot, i / 6) + 0.46, THREE.MathUtils.lerp(end * HALF, zEnd, i / 6), GALVANISED);
    }
    // Two pairs of legs below the longer flights.
    for (const t of start - foot > 3 ? [0.3, 0.64] : []) {
      const y = THREE.MathUtils.lerp(start, foot, t), z = THREE.MathUtils.lerp(end * HALF, zEnd, t);
      for (const e of [-1, 1]) {
        const g = groundAt(x + e * (width / 2 - 0.1), z) - 0.5;
        if (y - g > 1.2) steel.box(0.18, y - g - 0.3, 0.18, x + e * (width / 2 - 0.1), (y + g) / 2 - 0.15, z, STEEL);
      }
    }
    return { zEnd, foot };
  };
  const landings = [-1, 1].map((s) => ({ s, ...flight(s * MIDDLE, 3.2, layout.stair, s < 0 ? 'stair_sy' : 'stair_utc') }));
  if (layout.escape) flight(-MIDDLE, 1.6, -layout.stair, 'stair_escape');
  // The far end of a platform without a stair is closed off.
  for (const s of [-1, 1]) {
    if (layout.escape && s < 0) continue;
    // It stops short of the edge, where the track starts to curve and the cars swing out.
    const z = -layout.stair * (HALF - 0.04), y = top(z), short = 0.35, wide = WIDTH - short, middle = MIDDLE + short / 2;
    for (const h of [0.12, 1.4]) steel.box(wide, 0.06, 0.06, s * middle, y + h, z, STEEL);
    for (let i = 0; i <= 24; i++) steel.box(0.014, 1.24, 0.014, s * (INNER + short + (i / 24) * wide), y + 0.76, z, GALVANISED);
    solid(`end_${s}`, s * middle, y + 0.7, z, wide / 2, 0.72, 0.05, false);
  }

  // ---- Street level: name pylon, fare machine and validators ----
  for (const { s, zEnd } of landings) {
    const z = zEnd + layout.stair * 1.3, face = layout.stair < 0 ? Math.PI : 0, out = layout.stair;
    const px = s * 7.75, py = groundAt(px, z);
    steel.box(0.82, 2.55, 0.24, px, py + 1.22, z, 0x14283c);
    sign(px, py + 2.05, z + out * 0.125, face, 0.62, 0.44, ['MTS'], '#d5262f');
    sign(px, py + 1.22, z + out * 0.125, face, 0.68, 0.95, [...station.name.split(/ (?=Central|Health|Center)/), 'Blue Line', s < 0 ? 'to San Ysidro' : 'to UTC'], '#14283c');
    solid(`pylon_${s}`, px, py + 1.2, z, 0.41, 1.3, 0.12, false);
    const fx = s * 3.05, fy = groundAt(fx, z);
    steel.box(0.86, 1.85, 0.5, fx, fy + 0.9, z, 0xb7bcc0);
    steel.box(0.9, 0.3, 0.54, fx, fy + 1.92, z, 0x4d2a86);
    sign(fx, fy + 1.92, z + out * 0.275, face, 0.8, 0.22, ['PRONTO'], '#4d2a86');
    sign(fx, fy + 1.3, z + out * 0.253, face, 0.44, 0.32, ['Buy a pass', 'Load a card'], '#263a63', '#dfe9ff', true);
    steel.box(0.28, 0.12, 0.04, fx, fy + 0.62, z + out * 0.26, BLACK);
    solid(`fare_${s}`, fx, fy + 0.95, z, 0.43, 1, 0.25, false);
    const vx = s * 3.95, vy = groundAt(vx, z);
    steel.box(0.12, 1.1, 0.12, vx, vy + 0.55, z, GALVANISED);
    steel.box(0.26, 0.36, 0.14, vx, vy + 1.22, z, 0x4d2a86);
    sign(vx, vy + 1.24, z + out * 0.075, face, 0.2, 0.2, ['TAP'], '#f4f4f6', '#4d2a86');
  }

  // ---- Lift ----
  {
    const x = layout.lift * 10.55, z = layout.stair * (HALF - SEG / 2), R = 1.85, land = top(z), roof = land + 3.4, foot = groundAt(x, z), h = roof - foot, mid = (roof + foot) / 2;
    slab.box(4, 0.5, 4, x, foot + 0.02, z, PALE);
    steel.box(4.1, 0.2, 4.1, x, roof + 0.1, z, 0x6f7679);
    // Lift car and its guides show through the glass.
    slab.box(0.5, h, 2.4, x + layout.lift * 1.3, mid, z, PALE);
    steel.box(2, 2.4, 2, x - layout.lift * 0.2, land + 1.2, z, 0xa7adb0);
    for (const e of [-R, R]) {
      glass.box(0.03, h - 0.3, R * 2, x + e, mid, z, 0xffffff);
      glass.box(R * 2, h - 0.3, 0.03, x, mid, z + e, 0xffffff);
      for (const o of [-R, 0, R]) { steel.box(0.12, h, 0.12, x + e, mid, z + o, STEEL); if (!o) steel.box(0.1, h, 0.1, x, mid, z + e, STEEL); }
      for (let y = foot + 1.3; y < roof - 0.3; y += 1.3) { steel.box(R * 2, 0.06, 0.07, x, y, z + e, STEEL); steel.box(0.07, 0.06, R * 2, x + e, y, z, STEEL); }
    }
    const lx = layout.lift * (OUTER + (10.55 - R)) / 2, lw = 10.55 - R - OUTER;
    slab.box(lw, 0.3, SEG, lx, land - 0.15, z, 0xc9c5ba);
    solid('lift_landing', lx, land - 0.15, z, lw / 2, 0.15, SEG / 2, true);
    solid('lift', x, mid, z, R, h / 2, R, false);
    for (const e of [-SEG / 2, SEG / 2]) {
      for (const v of [0.12, 0.92, 1.4]) steel.box(lw, 0.05, 0.05, lx, land + v, z + e, STEEL);
      for (let i = 0; i < 9; i++) steel.box(0.014, 1.26, 0.014, lx + ((i + 0.5) / 9 - 0.5) * lw, land + 0.76, z + e, GALVANISED);
      solid(`lift_rail_${e}`, lx, land + 0.7, z + e, lw / 2, 0.72, 0.05, false);
    }
    const door = x - layout.lift * (R + 0.05), face = -layout.lift * Math.PI / 2;
    for (const y of [foot + 0.25, land]) {
      steel.box(0.12, 2.35, 1.6, door, y + 1.17, z, BLACK);
      for (const o of [-0.35, 0.35]) steel.box(0.15, 2.1, 0.67, door, y + 1.07, z + o, 0xa7adb0);
      sign(door - layout.lift * 0.08, y + 2.55, z, face, 1.4, 0.26, ['Elevator'], '#12304b');
    }
  }

  // ---- Crossheads that carry the platforms ----
  const under = [-30, -18, -6, 6, 18, 30];
  for (const z of under) {
    const y = top(z) - 0.55;
    slab.box(1.6, 1.0, 1.3, -MIDDLE, y - 0.7, z, PALE);
    slab.box(1.6, 1.0, 1.3, MIDDLE, y - 0.7, z, PALE);
    slab.box(OUTER * 2 - 0.4, 1.05, 1.5, 0, y - 1.95, z, PALE);
    for (const s of [-1, 1]) {
      const x = s * 4.2, foot = groundAt(x, z) - 1.2, h = y - 2.4 - foot;
      if (h <= 0.4) continue;
      slab.add(new THREE.CylinderGeometry(0.62, 0.62, h, 14).translate(x, foot + h / 2, z), PALE);
      solid(`bent_${s < 0 ? 'w' : 'e'}_${z}`, x, foot + h / 2, z, 0.6, h / 2, 0.6, false, 'trolley_viaduct_pier');
    }
  }

  // ---- Forecourt, laid on the real grade ----
  if (layout.plaza) {
    const zc = layout.stair * (HALF + 15.4), sheet = new THREE.PlaneGeometry(25, 10.6, 50, 20).rotateX(-Math.PI / 2).translate(0, 0, zc), p = sheet.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setY(i, groundAt(p.getX(i), p.getZ(i)) + 0.055);
    sheet.computeVertexNormals();
    const paving = new THREE.Mesh(sheet, makeSurfaceProcedural(new THREE.MeshStandardMaterial({ color: 0xc4bfb3, roughness: 0.88 }), 'slabs'));
    paving.name = 'trolley_entrance_paving';
    paving.receiveShadow = true;
    group.add(paving);
  }

  // ---- Meshes ----
  const put = (parts: Parts, material: THREE.Material, name: string, cast = true) => {
    const geometry = parts.build();
    if (!geometry) return;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  put(slab, makeSurfaceProcedural(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), 'hard'), 'station_concrete');
  put(steel, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.35 }), 'station_steel');
  put(smooth, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }), 'station_tactile', false);
  put(glass, new THREE.MeshStandardMaterial({ color: 0x9fc4c4, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.28, depthWrite: false }), 'station_glass', false);
  const lamp = new THREE.MeshStandardMaterial({ color: 0xfff4e0, emissive: 0xffe6bd, emissiveIntensity: 0.15, roughness: 0.45 });
  put(lamps, lamp, 'station_lamps', false);
  const light = new THREE.MeshStandardMaterial({
    color: 0x000000, emissive: 0xffd9a4, emissiveIntensity: 0, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  // The offline map audit also builds the station, without a page to draw on.
  if (typeof document !== 'undefined') light.map = createPoolTexture();
  const lit = new THREE.Mesh(mergeGeometries(pools)!, light);
  lit.name = 'trolley_lamp_pools';
  group.add(lit);
  emissiveMaterials.push(lamp, light);
  if (typeof document !== 'undefined') group.add(...drawSigns(signs));
  return { group, colliders, emissiveMaterials, animatedCallbacks: [] };
}

type SignSpec = { x: number; y: number; z: number; yaw: number; w: number; h: number; lines: readonly string[]; back: string; ink: string; lit?: boolean };
/** Every sign shares one drawn sheet, so a station's lettering costs two draw calls. */
function drawSigns(signs: readonly SignSpec[]): THREE.Mesh[] {
  const kinds = new Map<string, { spec: SignSpec; x: number; y: number; w: number; h: number }>(), SIZE = 1024;
  let x = 0, y = 0, row = 0;
  for (const spec of signs) {
    const key = [spec.lines, spec.w, spec.h, spec.back].join('|');
    if (kinds.has(key)) continue;
    const scale = Math.min(320, SIZE / spec.w, 300 / Math.min(1, spec.h)), w = Math.round(spec.w * Math.min(scale, 200)), h = Math.round(spec.h * Math.min(scale, 200));
    if (x + w > SIZE) { x = 0; y += row + 2; row = 0; }
    kinds.set(key, { spec, x, y, w, h });
    x += w + 2;
    row = Math.max(row, h);
  }
  const canvas = document.createElement('canvas'), height = y + row;
  canvas.width = SIZE;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const { spec, x: left, y: up, w, h } of kinds.values()) {
    ctx.fillStyle = spec.back;
    ctx.fillRect(left, up, w, h);
    ctx.fillStyle = spec.ink;
    const line = h / (spec.lines.length + 0.5);
    spec.lines.forEach((text, i) => {
      ctx.font = `600 ${line * 0.74}px Arial, sans-serif`;
      ctx.fillText(text, left + w / 2, up + h / 2 + (i - (spec.lines.length - 1) / 2) * line, w * 0.92);
    });
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return [false, true].flatMap((bright) => {
    const sheets = signs.filter((s) => Boolean(s.lit) === bright).map((spec) => {
      const { x: left, y: up, w, h } = kinds.get([spec.lines, spec.w, spec.h, spec.back].join('|'))!;
      const plane = new THREE.PlaneGeometry(spec.w, spec.h), uv = plane.getAttribute('uv');
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (left + uv.getX(i) * w) / SIZE, 1 - (up + (1 - uv.getY(i)) * h) / height);
      return plane.rotateY(spec.yaw).translate(spec.x, spec.y, spec.z);
    });
    if (!sheets.length) return [];
    const material = bright ? new THREE.MeshBasicMaterial({ map }) : new THREE.MeshStandardMaterial({ map, roughness: 0.5, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.12 });
    const mesh = new THREE.Mesh(mergeGeometries(sheets)!, material);
    mesh.name = 'station_signs';
    return [mesh];
  });
}
