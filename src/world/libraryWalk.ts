import * as THREE from 'three';
import type { ColliderBox } from '../types/world';
import { sampleElevation } from './terrain';
import { PartKit, createKitMaterial, scatter, solid, type Spot } from './propKit';
import detail from './libraryWalkDetail.json';
import stoneData from './libraryWalkStones.json';

export type LibraryWalkDetail = typeof detail;
export const libraryWalkDetail = detail;

/** The class-year stones start with 1967 and run through 2052, one per survey pad, north to south. */
const FIRST_YEAR = stoneData.firstClassYear;
const LAST_YEAR = stoneData.lastClassYear;
const PADS = stoneData.pads as Array<[number, number, number, number]>;
const YEAR_COUNT = LAST_YEAR - FIRST_YEAR + 1;
/** 6 ft square concrete seat with five cored holes through its promenade face. */
const STONE_HALF = 0.915;
const STONE_HEIGHT = 0.46;
const STONE_SKIRT = 0.3;
const WALK_WIDTH = 9.144;
const ATLAS_COLS = 8;
const ATLAS_ROWS = Math.ceil(YEAR_COUNT / ATLAS_COLS);
const TILE_WIDTH = 192;
const TILE_HEIGHT = 128;

/** The mapped stone row bends slightly, so everything beside the walk follows it. */
function stoneRowX(z: number): number {
  let i = 1;
  while (i < PADS.length - 1 && PADS[i][1] < z) i++;
  const [ax, az] = PADS[i - 1];
  const [bx, bz] = PADS[i];
  return ax + (bx - ax) * THREE.MathUtils.clamp((z - az) / (bz - az), 0, 1);
}

function makeStoneGeometry(): THREE.BufferGeometry {
  const c = 0.025;
  const h = STONE_HALF;
  const plan = new THREE.Shape([
    [-h, -h + c], [-h + c, -h], [h - c, -h], [h, -h + c], [h, h - c], [h - c, h], [-h + c, h], [-h, h - c],
  ].map(([x, y]) => new THREE.Vector2(x, y)));
  const kit = new PartKit().add(
    new THREE.ExtrudeGeometry(plan, { depth: STONE_HEIGHT + STONE_SKIRT, bevelEnabled: false })
      .rotateX(-Math.PI / 2).translate(0, -STONE_SKIRT, 0),
    0x7d7d79,
  );
  for (let k = -2; k <= 2; k++) {
    for (const side of [1, -1]) {
      kit.add(new THREE.CylinderGeometry(0.108, 0.108, 0.012, 14).rotateZ(Math.PI / 2).translate(side * h, 0.24, k * 0.33), 0x646466);
      kit.add(new THREE.CylinderGeometry(0.092, 0.092, 0.02, 14).rotateZ(Math.PI / 2).translate(side * h, 0.24, k * 0.33), 0x191a1c);
    }
  }
  return kit.build();
}

function makeYearsAtlas(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_COLS * TILE_WIDTH;
  canvas.height = ATLAS_ROWS * TILE_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#4a4b4b';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#dcdad2';
  for (let index = 0; index < YEAR_COUNT; index++) {
    const x = (index % ATLAS_COLS + 0.5) * TILE_WIDTH;
    const y = Math.floor(index / ATLAS_COLS) * TILE_HEIGHT;
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('CLASS OF', x, y + 36);
    ctx.font = 'bold 56px sans-serif';
    ctx.fillText(String(FIRST_YEAR + index), x, y + 84);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** One stone per survey pad along the west edge of Library Walk, 12 ft pitch. */
export function buildLibraryWalkDentils(
  textures: { sidewalkConcrete: THREE.Texture },
  colliders: ColliderBox[],
  appearance = libraryWalkDetail,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'library_walk_dentils';
  const material = createKitMaterial(0.93, 0);
  material.bumpMap = textures.sidewalkConcrete;
  material.bumpScale = 0.01;
  const seats = new THREE.InstancedMesh(makeStoneGeometry(), material, PADS.length);
  seats.name = 'library_walk_concrete_seats';
  seats.castShadow = seats.receiveShadow = true;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const matrix = new THREE.Matrix4();
  const w = Math.min(appearance.plaqueWidth, 0.3) / 2;
  const d = Math.min(appearance.plaqueLength, 0.45) / 2;
  PADS.forEach(([x, z], i) => {
    const year = FIRST_YEAR + i;
    const y = sampleElevation(x, z) - 0.02;
    const top = y + STONE_HEIGHT;
    seats.setMatrixAt(i, matrix.makeTranslation(x, y, z));
    colliders.push({
      id: `library_walk_dentil_${year}`,
      cx: x, cy: top - (STONE_HEIGHT + STONE_SKIRT) / 2, cz: z,
      halfW: STONE_HALF, halfH: (STONE_HEIGHT + STONE_SKIRT) / 2, halfD: STONE_HALF,
      rotY: 0, walkableTop: true,
    });

    // The year reads from the promenade: standing east, looking west.
    const px = x + STONE_HALF - 0.1 - w;
    const h = top + 0.004;
    positions.push(px - w, h, z + d, px + w, h, z + d, px + w, h, z - d, px - w, h, z - d);
    const u0 = (i % ATLAS_COLS + 0.02) / ATLAS_COLS;
    const u1 = u0 + 0.96 / ATLAS_COLS;
    const v1 = 1 - (Math.floor(i / ATLAS_COLS) + 0.02) / ATLAS_ROWS;
    const v0 = v1 - 0.96 / ATLAS_ROWS;
    uvs.push(u0, v1, u0, v0, u1, v0, u1, v1);
    indices.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  });
  const plaqueGeometry = new THREE.BufferGeometry();
  plaqueGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  plaqueGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  plaqueGeometry.setIndex(indices);
  plaqueGeometry.computeVertexNormals();
  const plaques = new THREE.Mesh(plaqueGeometry, new THREE.MeshStandardMaterial({
    map: makeYearsAtlas(), roughness: 0.7, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  }));
  plaques.name = 'library_walk_class_years';
  plaques.receiveShadow = true;
  group.add(seats, plaques);
  return group;
}

/** Side paths cross the stone row here. */
const CROSSING_Z = [265.8, 331.9];

/** Lamp posts stand in the stone row, in the gap after every sixth stone, with heads over the walk. */
export function libraryWalkLampSpots(): Spot[] {
  const spots: Spot[] = [];
  for (let i = 2; i < PADS.length - 1; i += 6) {
    if (PADS[i + 1][1] - PADS[i][1] > 5) continue;
    const x = (PADS[i][0] + PADS[i + 1][0]) / 2 - 0.35;
    const z = (PADS[i][1] + PADS[i + 1][1]) / 2;
    if (CROSSING_Z.some((crossing) => Math.abs(crossing - z) < 4)) continue;
    spots.push({ x, y: sampleElevation(x, z), z, yaw: Math.PI / 2 });
  }
  return spots;
}

/** Clipped hedge between the walk and the west side of Center Hall. */
export function libraryWalkHedge(): Array<{ x: number; z: number }> {
  const plants: Array<{ x: number; z: number }> = [];
  for (let z = 334; z < 372; z += 0.8) {
    if (z > 350 && z < 354) continue;
    plants.push({ x: stoneRowX(z) + STONE_HALF + WALK_WIDTH + 1.1, z });
  }
  return plants;
}

function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  draw(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Blue lamp-post banners of the campus arts campaign, hung towards the walk. */
function buildBanners(): THREE.Group {
  const spots = libraryWalkLampSpots();
  const group = scatter(
    new PartKit()
      .box(0.05, 0.04, 0.86, 0, 5.05, 0.42, 0x1c1d1f)
      .box(0.05, 0.04, 0.86, 0, 3.05, 0.42, 0x1c1d1f)
      .build(),
    createKitMaterial(), spots, 'library_walk_banner_arms',
  );
  const texture = canvasTexture(256, 640, (ctx) => {
    ctx.fillStyle = '#12609a';
    ctx.fillRect(0, 0, 256, 640);
    ctx.fillStyle = '#f4f8fb';
    ctx.font = 'bold 44px sans-serif';
    ['ART IS', 'MEANT', 'TO BE', 'AMPLIFIED'].forEach((line, i) => ctx.fillText(line, 20, 70 + i * 48, 216));
    for (const [color, y, bend] of [['#e8b23c', 350, 60], ['#d8674f', 400, 40], ['#3aa6b9', 450, 70]] as const) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.quadraticCurveTo(128, y - bend, 256, y + 10);
      ctx.lineTo(256, 540);
      ctx.lineTo(0, 540);
      ctx.fill();
    }
    ctx.fillStyle = '#0d2c4d';
    ctx.fillRect(0, 540, 256, 100);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 32px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('UC San Diego', 128, 602);
  });
  const flag = new THREE.BoxGeometry(0.02, 1.94, 0.76).translate(0, 4.05, 0.46);
  group.add(scatter(flag, new THREE.MeshStandardMaterial({ map: texture, color: texture ? 0xffffff : 0x12609a, roughness: 0.8 }), spots, 'library_walk_banners'));
  group.name = 'library_walk_banner_set';
  return group;
}

/** Price Center fountain: low round basin and a navy tiled drum with a bronze scalloped rim. */
function buildFountain(colliders: ColliderBox[]): THREE.Group {
  const group = new THREE.Group();
  group.name = 'library_walk_fountain';
  const spot: Spot = { x: 13.45, y: 0, z: 194.45, yaw: 0 };
  spot.y = sampleElevation(spot.x, spot.z);
  const lathe = (points: Array<[number, number]>) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 40);
  const kit = new PartKit().add(lathe([[1.95, -0.5], [1.95, 0.42], [1.6, 0.42], [1.6, 0.05]]), 0xb9b2a4);
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    kit.add(new THREE.CylinderGeometry(0.075, 0.06, 0.16, 6).translate(Math.cos(a) * 0.9, 1.22, Math.sin(a) * 0.9), 0x9c8a63);
  }
  kit.add(lathe([[0.98, 1.1], [0.98, 1.15], [0.7, 1.15]]), 0x8a7a58);
  const stone = new THREE.Mesh(kit.build(), createKitMaterial(0.8, 0.05));
  const tiles = canvasTexture(256, 128, (ctx) => {
    ctx.fillStyle = '#8ea3b4';
    ctx.fillRect(0, 0, 256, 128);
    for (let x = 0; x < 256; x += 16) {
      for (let y = 0; y < 128; y += 16) {
        ctx.fillStyle = ['#1f4a78', '#27578a', '#193f69'][(x * 7 + y * 3) / 16 % 3];
        ctx.fillRect(x + 1, y + 1, 14, 14);
      }
    }
  });
  if (tiles) {
    tiles.wrapS = THREE.RepeatWrapping;
    tiles.repeat.set(4, 1);
  }
  const drum = new THREE.Mesh(
    new THREE.CylinderGeometry(0.94, 0.94, 1.12, 32, 1, true).translate(0, 0.56, 0),
    new THREE.MeshStandardMaterial({ map: tiles, color: tiles ? 0xffffff : 0x22507f, roughness: 0.3 }),
  );
  const water = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.62, 32).rotateX(-Math.PI / 2).translate(0, 0.27, 0),
    new THREE.MeshStandardMaterial({ color: 0x4e7f8e, roughness: 0.08, metalness: 0.2 }),
  );
  const pool = new THREE.Mesh(new THREE.CircleGeometry(0.85, 24).rotateX(-Math.PI / 2).translate(0, 1.1, 0), water.material);
  for (const mesh of [stone, drum]) mesh.castShadow = mesh.receiveShadow = true;
  group.add(stone, drum, water, pool);
  group.position.set(spot.x, spot.y, spot.z);
  // Two crossed boxes follow the round basin closely enough to walk around it.
  colliders.push(solid(spot, 'library_walk_fountain_a', 'fountain', 1.8, 0.42, 0.75, true));
  colliders.push(solid(spot, 'library_walk_fountain_b', 'fountain', 0.75, 0.42, 1.8, true));
  colliders.push(solid(spot, 'library_walk_fountain_c', 'fountain', 1.36, 0.42, 1.36, true));
  colliders.push(solid(spot, 'library_walk_fountain_drum', 'fountain', 0.85, 1.25, 0.85));
  return group;
}

export function buildLibraryWalkGrounds(colliders: ColliderBox[]): THREE.Group {
  const group = new THREE.Group();
  group.name = 'library_walk_grounds';
  group.add(buildBanners(), buildFountain(colliders));
  return group;
}
