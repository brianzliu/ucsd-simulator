import * as THREE from 'three';
import { makeSurfaceProcedural } from '../engine/proceduralSurface';
import type { UcsdTextureSet } from '../engine/textures';
import type { ColliderBox, PathSpec } from '../types/world';
import { worldToGeo } from './projection';
import { sampleElevation } from './terrain';
import survey from './northCampusGroundSurvey.json';
import seventh from './seventhSurvey.json';
import { clipOutsideMarshallFlights } from './marshallStairs';

// Candidate paths on surveyed concrete, using the 2026 Marshall and
// Seventh trace. Crossing widths and materials still come from OSM tags.
const seventhWalks = new Set(['West frontage walk', 'The Strand', 'West south court walk']);
export const NORTH_CAMPUS_SITE_PATHS: PathSpec[] = [
  ...survey.filter((entry) => entry.kind === 'walk').map((entry) => ({
    id: entry.id, points: entry.points, width: (entry as { width?: number }).width })),
  ...seventh.land.filter(({ name }) => seventhWalks.has(name))
    .map(({ name, points }) => ({ id: name.toLowerCase().replaceAll(' ', '_'), points, width: undefined as number | undefined })),
].map(({ id, points, width }) => ({
  id: `north_campus_${id}`,
  name: id.replaceAll('_', ' '),
  surface: 'concrete',
  widthMeters: width ?? 2.35,
  points: points.map(([x, z]) => worldToGeo(x, z)),
}));

/** OSM planted tree groups (natural=wood) in the north corridor, as east/south metre rings. */
export const NORTH_CAMPUS_GROVES: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = survey
  .filter((entry) => entry.kind === 'grove')
  .map(({ points }) => points.map(([x, z]) => [x, z] as const));

export function buildNorthCampusLandscape(_textures?: UcsdTextureSet): { group: THREE.Group; colliders: ColliderBox[] } {
  const group = new THREE.Group();
  group.name = 'north_campus_traced_landscape';
  const colliders: ColliderBox[] = [];
  const materials = {
    lawn: makeSurfaceProcedural(new THREE.MeshStandardMaterial({ name: 'north campus lawn', vertexColors: true, roughness: 0.96 }), 'lawn'),
    plaza: new THREE.MeshStandardMaterial({ name: 'north campus plaza', vertexColors: true, roughness: 0.92 }),
    // Bark mulch, shaded in world space (proceduralSurface.ts) so the planted banks do not read as flat paint.
    bed: makeSurfaceProcedural(new THREE.MeshStandardMaterial({ name: 'north campus planting bed', vertexColors: true, roughness: 0.98 }), 'mulch'),
  };

  function buildSurface(id: string, points: number[][], kind: keyof typeof materials, offset: number, source: string): void {
    const outline = points.map(([x, z]) => new THREE.Vector2(x, z));
    const tris = THREE.ShapeUtils.triangulateShape(outline.slice(), []);
    const vertices: number[] = [];
    const colors: number[] = [];
    // Flat procedural colour, varied by hashed world position so nothing repeats.
    const base = new THREE.Color({ lawn: 0x5f8a3a, plaza: 0xcfc8ba, bed: 0x6e5d46 }[kind]);
    const tint = new THREE.Color();
    function tessellate(a: THREE.Vector2, b: THREE.Vector2, c: THREE.Vector2, depth: number): void {
      // About 1 m triangles: coarser ones cut across sculpted stair banks and the
      // lidar relief, so the ground poked through and walk ribbons met the surface.
      if (depth < 10 && Math.max(a.distanceToSquared(b), b.distanceToSquared(c), c.distanceToSquared(a)) > 1.3) {
        const ab = a.clone().lerp(b, 0.5);
        const bc = b.clone().lerp(c, 0.5);
        const ca = c.clone().lerp(a, 0.5);
        tessellate(a, ab, ca, depth + 1);
        tessellate(ab, b, bc, depth + 1);
        tessellate(ca, bc, c, depth + 1);
        tessellate(ab, bc, ca, depth + 1);
        return;
      }
      for (const p of ((b.y - a.y) * (c.x - a.x) - (b.x - a.x) * (c.y - a.y) >= 0 ? [a, b, c] : [a, c, b])) {
        vertices.push(p.x, sampleElevation(p.x, p.y) + offset, p.y);
        const n = Math.sin(p.x * 0.37 + Math.cos(p.y * 0.23) * 2.1) * Math.sin(p.y * 0.41 - p.x * 0.17);
        const m = Math.sin(p.x * 1.91 + p.y * 1.33) * 0.5;
        const k = 1 + (kind === 'lawn' ? 0.13 : 0.05) * (n + m * 0.5);
        tint.copy(base).multiplyScalar(k);
        if (kind === 'lawn') tint.offsetHSL(0.012 * n, 0, 0);
        colors.push(tint.r, tint.g, tint.b);
      }
    }
    for (const [a, b, c] of tris) tessellate(outline[a], outline[b], outline[c], 0);
    if (!vertices.length) return;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    // Marshall flights carry their own decks over graded ground; a traced surface stops at their cheeks.
    const mesh = new THREE.Mesh(clipOutsideMarshallFlights(geometry), materials[kind]);
    mesh.name = `north_ground_${id}`;
    mesh.userData.source = source;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  const beds = survey.filter(({ kind }) => kind === 'bed').map(({ points }) => points);
  for (const feature of survey) {
    if (feature.kind === 'plaza' || feature.kind === 'lawn' || feature.kind === 'bed') {
      // Layering, bottom to top: lawn 0.03, plaza 0.055, then the path ribbons (asphalt 0.075, concrete
      // 0.105 in the north corridor) and planting beds 0.16. Each layer is at least 2.5 cm clear of the
      // next so overlapping traced polygons and ribbons do not z-fight.
      const offset = (feature as { offset?: number }).offset ??
        (feature.kind === 'bed' ? 0.16 : feature.kind === 'plaza' ? 0.055 : 0.03);
      buildSurface(feature.id, feature.points, feature.kind, offset, `northCampusGroundSurvey.json#${feature.id}`);
    }
  }
  for (const feature of seventh.land) {
    if (feature.kind === 'lawn') {
      const planting = feature.name.includes('beds');
      buildSurface(feature.name, feature.points, planting ? 'bed' : 'lawn', planting ? 0.15 : 0.079,
        `seventhSurvey.json#land/${feature.name}`);
      if (planting) beds.push(feature.points);
    }
  }

  const foliage: Array<{ x: number; z: number; scale: number; tone: number }> = [];
  function pointInBed(x: number, z: number, points: number[][]): boolean {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [ax, az] = points[i];
      const [bx, bz] = points[j];
      if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
    }
    return inside;
  }
  for (const points of beds) {
    const xs = points.map(([x]) => x);
    const zs = points.map(([, z]) => z);
    for (let x = Math.min(...xs) + 0.7; x < Math.max(...xs); x += 1.45) {
      for (let z = Math.min(...zs) + 0.55; z < Math.max(...zs); z += 1.6) {
        const phase = Math.sin(x * 19 + z * 31);
        const px = x + 0.32 * phase;
        const pz = z + 0.28 * Math.cos(phase * 4);
        if (![[-0.35, 0], [0.35, 0], [0, -0.35], [0, 0.35]]
          .every(([dx, dz]) => pointInBed(px + dx, pz + dz, points))) continue;
        foliage.push({ x: px, z: pz, scale: 0.28 + 0.23 * Math.abs(phase), tone: Math.abs(phase) });
      }
    }
  }
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.97 });
  const shrubs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), leafMat, foliage.length);
  const transform = new THREE.Object3D();
  const leafColor = new THREE.Color();
  const sage = new THREE.Color(0x7a895b);
  const grass = new THREE.Color(0x3f542e);
  foliage.forEach(({ x, z, scale, tone }, i) => {
    transform.position.set(x, sampleElevation(x, z) + 0.18 + scale * 0.39, z);
    transform.rotation.set(0.11, 5 * tone, -0.12);
    transform.scale.set(scale * 1.28, scale * 0.74, scale);
    transform.updateMatrix();
    shrubs.setMatrixAt(i, transform.matrix);
    shrubs.setColorAt(i, leafColor.copy(grass).lerp(sage, tone));
  });
  shrubs.name = 'north_campus_planting_beds';
  shrubs.castShadow = true;
  shrubs.receiveShadow = true;
  group.add(shrubs);

  // The Marshall aerial stair traces are edges across the width of each
  // flight. Build shallow risers perpendicular to the edge, selecting their
  // rise direction and total lift from the surrounding terrain samples.
  const treads: Array<{ width: number; depth: number; height: number; cx: number; cy: number; cz: number; yaw: number }> = [];
  for (const feature of survey.filter(({ kind }) => kind === 'steps')) {
    for (let i = 1; i < feature.points.length; i++) {
      const [ax, az] = feature.points[i - 1];
      const [bx, bz] = feature.points[i];
      const width = Math.hypot(bx - ax, bz - az);
      if (width < 1.1) continue;
      const px = (ax + bx) / 2;
      const pz = (az + bz) / 2;
      let nx = -(bz - az) / width;
      let nz = (bx - ax) / width;
      const run = 2.1;
      const aY = sampleElevation(px - nx * run / 2, pz - nz * run / 2);
      const bY = sampleElevation(px + nx * run / 2, pz + nz * run / 2);
      if (bY < aY) { nx = -nx; nz = -nz; }
      const rise = Math.min(0.94, Math.abs(bY - aY));
      if (rise < 0.14) continue;
      const count = Math.min(7, Math.max(2, Math.ceil(rise / 0.16)));
      const depth = run / count;
      const yaw = Math.atan2(nx, nz);
      for (let step = 0; step < count; step++) {
        const offset = (step + 0.5) * depth - run / 2;
        const cx = px + nx * offset;
        const cz = pz + nz * offset;
        const y = Math.max(sampleElevation(cx, cz) + 0.12, Math.min(aY, bY) + rise * ((step + 1) / count));
        const height = 0.33;
        const cy = y - height / 2;
        treads.push({ width, depth, height, cx, cy, cz, yaw });
        colliders.push({ id: `north_trace_${feature.id}_${i}_${step}`, cx, cy, cz, halfW: width / 2,
          halfH: height / 2, halfD: depth / 2, rotY: yaw, walkableTop: true });
      }
    }
  }
  const stairs = new THREE.InstancedMesh(new THREE.BoxGeometry(), materials.plaza, treads.length);
  treads.forEach(({ width, depth, height, cx, cy, cz, yaw }, i) => {
    transform.position.set(cx, cy, cz);
    transform.rotation.set(0, yaw, 0);
    transform.scale.set(width, height, depth + 0.004);
    transform.updateMatrix();
    stairs.setMatrixAt(i, transform.matrix);
  });
  stairs.name = 'marshall_traced_terrace_stairs';
  stairs.receiveShadow = true;
  group.add(stairs);
  return { group, colliders };
}
