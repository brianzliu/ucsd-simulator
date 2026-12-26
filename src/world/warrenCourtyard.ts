import { makeSurfaceProcedural, SURFACE_TEXTURE_MEAN } from '../engine/proceduralSurface';
import * as THREE from 'three';
import type { ColliderBox } from '../types/world';
import type { UcsdTextureSet } from '../engine/textures';
import { geoToWorld } from './projection';
import { sampleElevation } from './terrain';
import { JACOBS_ORIGIN } from './jacobsHallSurvey';

type Pixel = readonly [number, number];

// Feature edges traced on the 800 × 680 review crop of the aerial photo.
// The bounds are the returned export extent, not the requested bounding box.
const northwest = geoToWorld({ lon: -117.23455, lat: 32.88231125 });
const southeast = geoToWorld({ lon: -117.23370, lat: 32.88158875 });
const world = ([u, v]: Pixel) => new THREE.Vector2(
  THREE.MathUtils.lerp(northwest.x, southeast.x, u / 800),
  THREE.MathUtils.lerp(northwest.z, southeast.z, v / 680),
);
const worldXz = ([x, z]: Pixel) => new THREE.Vector2(x, z);

function rectPixels(x0: number, z0: number, x1: number, z1: number): Pixel[] {
  return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
}

export function buildWarrenCourtyard(_textures: UcsdTextureSet): { group: THREE.Group; colliders: ColliderBox[] } {
  const group = new THREE.Group();
  group.name = 'warren_academic_courtyard';
  const colliders: ColliderBox[] = [];

  // Sunlit samples normalized for shared campus textures.
  // Never put a negative polygonOffset on the bottom base paving layer; otherwise
  // it wins the depth test over higher grass/mulch layers at oblique camera angles.
  const baseConcrete = makeSurfaceProcedural(new THREE.MeshStandardMaterial({
    color: 0xe6dfd3, roughness: 0.92,
  }), 'slabs', SURFACE_TEXTURE_MEAN.sidewalkConcrete);
  const inset = makeSurfaceProcedural(new THREE.MeshStandardMaterial({
    color: 0xc2bbb1, roughness: 0.91,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  }), 'hard', SURFACE_TEXTURE_MEAN.sidewalkConcrete);
  const grass = makeSurfaceProcedural(new THREE.MeshStandardMaterial({
    color: 0x7c9b3f, roughness: 0.96,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }), 'lawn', SURFACE_TEXTURE_MEAN.campusGrass);
  const mulch = makeSurfaceProcedural(new THREE.MeshStandardMaterial({
    color: 0x9b866d, roughness: 0.98,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  }), 'hard', SURFACE_TEXTURE_MEAN.sidewalkConcrete);

  // Inscribed slate pavers beside the Bear.
  const slate = makeSurfaceProcedural(new THREE.MeshStandardMaterial({
    color: 0x969591, roughness: 0.85,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  }), 'hard', SURFACE_TEXTURE_MEAN.sidewalkConcrete);

  function surface(
    name: string,
    pixels: readonly Pixel[],
    material: THREE.Material,
    offset: number,
    project = world,
    subdivision = 5,
    tileMeters = 3.1,
  ) {
    const outline = pixels.map(project);
    const triangles = THREE.ShapeUtils.triangulateShape(outline, []);
    const positions: number[] = [];
    const uv: number[] = [];
    // Subdivide the traced surfaces so they follow the same grade as the paths and player.
    function triangle(a: THREE.Vector2, b: THREE.Vector2, c: THREE.Vector2, depth: number) {
      if (depth > 0) {
        const ab = a.clone().lerp(b, 0.5);
        const bc = b.clone().lerp(c, 0.5);
        const ca = c.clone().lerp(a, 0.5);
        triangle(a, ab, ca, depth - 1);
        triangle(ab, b, bc, depth - 1);
        triangle(ca, bc, c, depth - 1);
        triangle(ab, bc, ca, depth - 1);
        return;
      }
      const yCross = (b.y - a.y) * (c.x - a.x) - (b.x - a.x) * (c.y - a.y);
      for (const p of yCross >= 0 ? [a, b, c] : [a, c, b]) {
        positions.push(p.x, sampleElevation(p.x, p.y) + offset, p.y);
        uv.push(p.x / tileMeters, p.y / tileMeters);
      }
    }
    for (const [a, b, c] of triangles) triangle(outline[a], outline[b], outline[c], subdivision);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Continuous concrete paving traced along the plaza & south buildings (no satellite bleed).
  surface('warren_mall_base_paving', [
    [164, -18], [392, -18], [392, 106], [164, 106], [164, 72], [136, 72], [184, 20], [164, 20],
  ], baseConcrete, 0.14, worldXz, 7, 3.6);

  // Academic Courtyard (Jacobs / PFBH / CSE) paving & lawns
  surface('court_paving', [
    [166, 133], [233, 100], [310, 174], [404, 202], [467, 262], [556, 303],
    [660, 344], [721, 393], [676, 441], [555, 550], [496, 609], [454, 627],
    [403, 607], [369, 531], [286, 449], [210, 349], [169, 239],
  ], baseConcrete, 0.142);
  surface('bear_lawn', [
    [230, 201], [290, 182], [377, 219], [440, 268], [464, 322], [419, 434],
    [393, 468], [343, 405], [277, 327],
  ], grass, 0.21);
  surface('east_lawn', [[484, 330], [618, 365], [652, 389], [438, 458], [458, 404]], grass, 0.21);
  surface('south_lawn', [[441, 480], [642, 417], [557, 497], [476, 555]], grass, 0.21);

  surface('bear_lawn_diagonal', [[229, 195], [245, 183], [417, 435], [399, 447]], slate, 0.23);
  surface('cross_court_walk', [[404, 443], [653, 382], [669, 397], [413, 464]], inset, 0.235);
  surface('atkinson_to_south_walk', [
    [485, 320], [502, 331], [440, 450], [431, 490], [422, 604],
    [399, 603], [410, 479], [421, 431],
  ], inset, 0.235);

  // Broom-finished concrete on the north side of Warren Mall follows
  // the apron and shallow walk into the three mapped Jacobs entrances.
  const jacobs = geoToWorld(JACOBS_ORIGIN);
  const apron = ([x, z]: Pixel) => new THREE.Vector2(jacobs.x + x, jacobs.z + z);
  const broomConcrete = makeSurfaceProcedural(new THREE.MeshStandardMaterial({
    color: 0xe3ddd2, roughness: 0.95,
    polygonOffset: true, polygonOffsetFactor: -1,
  }), 'hard', SURFACE_TEXTURE_MEAN.sidewalkConcrete);
  surface('jacobs_mall_apron', [
    [-77, 20], [-66, 20], [-62, 18.4], [-27, 18.4], [-10, 18.1], [17, 17.8],
    [25.4, 12], [27, 22], [28, 31], [18, 35], [-67, 35], [-78, 31],
  ], broomConcrete, 0.165, apron, 6, 1.8);
  surface('jacobs_south_lobby_walk', [
    [-53.7, 20.4], [-43.6, 20.4], [-41.9, 12.5], [-43, 4.1], [-50.7, 4.3],
    [-52.6, 11.5],
  ], broomConcrete, 0.165, apron, 5, 1.8);
  surface('jacobs_mall_entry_walk', [[-1, 20], [7.6, 20], [7.6, 0], [-1, 0]], broomConcrete, 0.165, apron, 5, 1.8);
  surface('jacobs_west_entry_walk', [[-84, -21], [-75.6, -21], [-75.6, -13], [-84, -13]],
    broomConcrete, 0.165, apron, 5, 1.8);

  // Warren Mall, traced on the orthophoto: stepped lawns, then a diagonal grid of dark
  // aggregate bands over pale concrete running to the Engineering II portal.
  const lawns: [string, Pixel[]][] = [
    ['west', [[169, -9.5], [191, -9.5], [191, -6.3], [194.3, -6.3], [194.3, -2.6], [198, -2.6], [198, 4.8], [194.3, 4.8],
      [194.3, 8.8], [191, 8.8], [191, 12], [169.5, 12], [165.5, 6], [167, 0], [165.8, -3]]],
    ['middle', [[213.7, -10], [220.8, -10], [220.8, -6.3], [224.3, -6.3], [224.3, -2.6], [228, -2.6], [228, 4.8], [224.3, 4.8],
      [224.3, 8.8], [220.8, 8.8], [220.8, 12], [213.7, 12], [213.7, 8.8], [210.4, 8.8], [210.4, 4.8], [206.7, 4.8],
      [206.7, -2.6], [210.4, -2.6], [210.4, -6.3], [213.7, -6.3]]],
    ['east', [[243.6, -10], [243.6, -6.6], [240, -6.6], [240, -2.6], [236.6, -2.6], [236.6, 4.8], [240, 4.8], [240, 8.4],
      [243.6, 8.4], [243.6, 10], [279, 9.5], [281.6, 5], [278.6, 2], [281.6, -1], [278.6, -4], [281.6, -7], [278.4, -10.3]]],
    ['cmrr', rectPixels(222, 20, 238.2, 27.3)],
    ['powell', [[239.6, 20], [257.5, 20], [256, 25.5], [252, 28.2], [239.6, 27.2]]],
    ['wlh_court', rectPixels(323.4, 30.8, 330, 49)],
    ['residential_green', [[443, -304], [450, -311], [470.5, -290.5], [485.5, -278.5], [470, -262], [455, -268], [446, -277], [443, -290]]],
  ];
  for (const [name, outline] of lawns) surface(`warren_mall_${name}_lawn`, outline, grass, 0.21, worldXz, 5, 4);
  const aggregate = makeSurfaceProcedural(new THREE.MeshStandardMaterial({
    color: 0x9a8a80, roughness: 0.96,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  }), 'hard', SURFACE_TEXTURE_MEAN.sidewalkConcrete);
  const GRID = { x0: 282, x1: 368, z0: -12.5, z1: 13, period: 6, half: 0.2 };
  for (let c = 270; c < 384; c += GRID.period) for (const slope of [1, -1]) {
    // x + z = c + 4.4 and x - z = c; clip each band to the paved rectangle.
    const at = (z: number) => slope > 0 ? c + 4.4 - z : c + z;
    const inside = [GRID.z0, GRID.z1, ...[GRID.x0, GRID.x1].map((x) => slope > 0 ? c + 4.4 - x : x - c)]
      .filter((z) => z >= GRID.z0 && z <= GRID.z1 && at(z) >= GRID.x0 - 0.01 && at(z) <= GRID.x1 + 0.01).sort((a, b) => a - b);
    const [za, zb] = [inside[0], inside[inside.length - 1]];
    if (zb - za > 1) surface('warren_mall_band', [[at(za) - GRID.half, za], [at(za) + GRID.half, za], [at(zb) + GRID.half, zb], [at(zb) - GRID.half, zb]], aggregate, 0.18, worldXz, 4);
  }
  surface('warren_mall_axis', rectPixels(281.8, -1.5, 350, -0.3), aggregate, 0.182, worldXz, 6);
  for (const [x, z] of [[290.2, -6.8], [308.2, -6.8], [326.2, -6.8], [290.2, 5.2], [308.2, 5.2], [326.2, 5.2]]) {
    surface('warren_mall_aggregate_cell', [[x - 3, z], [x, z - 3], [x + 3, z], [x, z + 3]], aggregate, 0.181, worldXz, 3);
  }
  surface('warren_mall_portal_aggregate', [[357, -11], [368, -2.6], [368, 2], [357, 11], [349, 3], [346, 0]], aggregate, 0.176, worldXz, 5);
  // Planting beds along the lecture hall front, split by its two door walks.
  for (const [x0, x1] of [[292.4, 298.4], [303.6, 312.6], [316.5, 340]]) surface('warren_mall_wlh_bed', rectPixels(x0, 14.8, x1, 24.4), mulch, 0.175, worldXz, 4);
  // Broom-finished decks around the Canyonview pools and the front-desk court.
  surface('canyonview_west_deck', [[484, 28], [526, 28], [531, 67], [525, 69], [527, 92], [486, 94], [482.5, 80]], baseConcrete, 0.1, worldXz, 6);
  surface('canyonview_east_deck', [[548, -3], [580, -7.5], [589, 48], [584, 56], [557, 59], [547.5, 30], [541.5, 29], [540.5, 24], [551, 22]], baseConcrete, 0.1, worldXz, 6);
  surface('canyonview_front_court', [[559, 59], [574, 57], [583, 67], [575, 73], [561.5, 76]], baseConcrete, 0.1, worldXz, 5);
  // Sand volleyball courts on the residential green.
  const sand = makeSurfaceProcedural(new THREE.MeshStandardMaterial({
    color: 0xe3cda4, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }), 'hard', SURFACE_TEXTURE_MEAN.sidewalkConcrete);
  surface('warren_sand_north', [[451, -317.5], [457.5, -324], [477.5, -303], [470, -295.5]], sand, 0.19, worldXz, 5);
  surface('warren_sand_south', [[471.5, -296.5], [479, -304], [495, -288.5], [488, -281]], sand, 0.19, worldXz, 5);

  // Southwest triangular decomposed-granite / mulch planting bed (Photos 1, 2, 3)
  surface('warren_mall_sw_mulch_bed', [[136, 20], [184, 20], [136, 68]], mulch, 0.175, worldXz, 5, 3.2);

  // Paired planters on the Academic Courtyard terrace.
  const planterWall = new THREE.MeshStandardMaterial({ color: 0xac896f, roughness: 0.91 });
  const planterTop = makeSurfaceProcedural(new THREE.MeshStandardMaterial({ color: 0x66733b, roughness: 1 }), 'lawn', SURFACE_TEXTURE_MEAN.campusGrass);
  const planterLength = 3.6;
  const planterDepth = planterLength / 2.1;
  for (const pixel of [[570, 539], [551, 556], [532, 573]] as const) {
    const { x, y: z } = world(pixel);
    const ground = sampleElevation(x, z);
    const box = new THREE.Mesh(new THREE.BoxGeometry(planterLength, 0.51, planterDepth), planterWall);
    box.position.set(x, ground + 0.37, z);
    box.rotation.y = Math.PI / 4;
    box.receiveShadow = true;
    box.castShadow = true;
    const plants = new THREE.Mesh(new THREE.BoxGeometry(planterLength - 0.25, 0.16, planterDepth - 0.25), planterTop);
    plants.position.set(x, ground + 0.69, z);
    plants.rotation.y = box.rotation.y;
    plants.receiveShadow = true;
    group.add(box, plants);
    colliders.push({
      id: `warren_planter_${pixel[0]}`, cx: x, cy: ground + 0.44, cz: z,
      halfW: planterLength / 2, halfH: 0.32, halfD: planterDepth / 2,
      rotY: box.rotation.y, walkableTop: false, tag: 'warren_courtyard',
    });
  }

  // Instanced foundation shrubs & ornamental plantings (Photo 0, 1, 2, 3, 4, 5).
  const shrubs: Array<{ x: number; z: number; sx: number; sy: number; sz: number; color: number }> = [];
  const pushRow = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    step: number,
    sy: number,
    radius: number,
    colors: readonly number[],
  ) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const count = Math.max(2, Math.round(len / step));
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const jitter = Math.sin(i * 2.3 + x0) * 0.14;
      shrubs.push({
        x: THREE.MathUtils.lerp(x0, x1, t) + jitter,
        z: THREE.MathUtils.lerp(z0, z1, t) - jitter,
        sx: radius * (0.85 + 0.25 * Math.abs(Math.sin(i * 1.7))),
        sy: sy * (0.85 + 0.25 * Math.abs(Math.cos(i * 1.3))),
        sz: radius * (0.85 + 0.25 * Math.abs(Math.cos(i * 2.1))),
        color: colors[i % colors.length],
      });
    }
  };

  const hedgeColors = [0x3d5b2d, 0x4b6a35, 0x344f26, 0x55733d];
  const chaparralColors = [0x687747, 0x596a3f, 0x7a8552, 0x4f6137];

  // Powell Lab north & west foundation hedge (Photo 0)
  pushRow(241.5, 33.8, 258.5, 33.8, 1.4, 0.52, 0.85, hedgeColors);
  pushRow(241.8, 35.5, 241.8, 69.5, 1.6, 0.56, 0.9, hedgeColors);
  // CMRR north terrace hedges (Photo 0 & Photo 1)
  pushRow(190.5, 40.5, 201.5, 40.5, 1.5, 0.52, 0.82, hedgeColors);
  pushRow(205.5, 28.9, 217.0, 28.9, 1.5, 0.52, 0.82, hedgeColors);
  pushRow(222.5, 33.4, 234.5, 33.4, 1.5, 0.52, 0.82, hedgeColors);
  // WLH north edge & interior courtyard shrubs (Photos 4 & 5)
  pushRow(293.5, 23.4, 297.5, 23.4, 1.8, 0.54, 0.88, hedgeColors);
  pushRow(317.5, 23.4, 339.0, 23.4, 1.8, 0.54, 0.88, hedgeColors);
  pushRow(324.0, 32.0, 324.0, 48.0, 1.8, 0.65, 0.95, hedgeColors);
  pushRow(329.4, 32.0, 329.4, 48.0, 1.8, 0.65, 0.95, hedgeColors);
  // HDSI west & north foundation greenery (Photos 4 & 5)
  pushRow(346.5, 35.5, 346.5, 55.5, 1.8, 0.62, 0.95, hedgeColors);
  pushRow(346.5, 76.0, 346.5, 96.0, 1.8, 0.62, 0.95, hedgeColors);

  // Scattered drought-tolerant shrubs inside the SW triangular mulch bed (Photos 1 & 2)
  for (let i = 0; i < 24; i++) {
    const u = ((i * 37) % 100) / 100;
    const v = ((i * 53 + 19) % 100) / 100;
    const a = u * 0.82;
    const b = (1 - a) * v * 0.82;
    const x = 139 + a * 40 + b * 2;
    const z = 22 + a * 2 + b * 40;
    shrubs.push({
      x,
      z,
      sx: 0.7 + (i % 3) * 0.25,
      sy: 0.42 + (i % 4) * 0.12,
      sz: 0.7 + ((i + 1) % 3) * 0.22,
      color: chaparralColors[i % chaparralColors.length],
    });
  }

  const shrubGeo = new THREE.IcosahedronGeometry(1, 1);
  const shrubMat = makeSurfaceProcedural(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    flatShading: true,
  }), 'lawn', SURFACE_TEXTURE_MEAN.campusGrass);
  const shrubInst = new THREE.InstancedMesh(shrubGeo, shrubMat, shrubs.length);
  shrubInst.name = 'warren_foundation_shrubs';
  shrubInst.castShadow = true;
  shrubInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  shrubs.forEach((s, idx) => {
    const y = sampleElevation(s.x, s.z);
    dummy.position.set(s.x, y + s.sy * 0.62, s.z);
    dummy.rotation.set(0, idx * 0.7, 0);
    dummy.scale.set(s.sx, s.sy, s.sz);
    dummy.updateMatrix();
    shrubInst.setMatrixAt(idx, dummy.matrix);
    col.setHex(s.color);
    shrubInst.setColorAt(idx, col);
  });
  shrubInst.instanceMatrix.needsUpdate = true;
  if (shrubInst.instanceColor) shrubInst.instanceColor.needsUpdate = true;
  group.add(shrubInst);

  return { group, colliders };
}
