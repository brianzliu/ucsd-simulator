import * as THREE from 'three';
import type { PathSpec } from '../types/world';
import { geoToWorld } from './projection';
import { sampleElevation } from './terrain';

const FIRST_CLASS_YEAR = 1968;
const LAST_CLASS_YEAR = 2026;
const STONE_COUNT = LAST_CLASS_YEAR - FIRST_CLASS_YEAR + 1; // 59 stones

// Central walkable Muir -> Sixth -> Marshall Ridge Walk corridor (z ≈ +579m to -248m)
const SPAN_START_ARC_M = 398;
const SPAN_END_ARC_M = 1228;

const PLAQUE_WIDTH = 1.55;
const PLAQUE_LENGTH = 0.95;
const FRAME_WIDTH = 1.70;
const FRAME_HEIGHT = 0.028;
const FRAME_LENGTH = 1.10;

// Ridge Walk ribbon sits at groundY + 0.115; plaques sit proud at +0.128 (frames top at +0.126)
const PLAQUE_Y_OFFSET = 0.128;
const FRAME_TOP_Y_OFFSET = 0.126;

const ATLAS_COLS = 8;
const ATLAS_ROWS = 8;
const TILE_W = 256;
const TILE_H = 128;
const ATLAS_W = ATLAS_COLS * TILE_W; // 2048
const ATLAS_H = ATLAS_ROWS * TILE_H; // 1024

export interface RidgeWalkStoneDisposables {
  textures?: THREE.Texture[];
  materials?: THREE.Material[];
  geometries?: THREE.BufferGeometry[];
}

export interface StonePlacementSample {
  year: number;
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
  yaw: number;
  localX: THREE.Vector3;
  localY: THREE.Vector3;
  localZ: THREE.Vector3;
}

interface DecadeStoneTheme {
  baseFill: string;
  speckleDark: string;
  speckleLight: string;
  borderOuter: string;
  borderInner: string;
  headerColor: string;
  yearColor: string;
  shadowColor: string;
  accentColor: string;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getDecadeStoneTheme(year: number): DecadeStoneTheme {
  if (year < 1980) {
    // Classic 1968–1979 light Sierra granite with navy & aged bronze
    return {
      baseFill: '#cbc6bc',
      speckleDark: 'rgba(66, 63, 58, 0.24)',
      speckleLight: 'rgba(248, 245, 238, 0.34)',
      borderOuter: '#8d6e26',
      borderInner: '#182b49',
      headerColor: '#182b49',
      yearColor: '#13223a',
      shadowColor: 'rgba(255, 255, 255, 0.42)',
      accentColor: '#9c7822',
    };
  }
  if (year < 2000) {
    // 1980–1999 warm coastal sandstone / terrazzo granite
    return {
      baseFill: '#d2c2aa',
      speckleDark: 'rgba(84, 62, 42, 0.22)',
      speckleLight: 'rgba(255, 248, 236, 0.32)',
      borderOuter: '#9a6f20',
      borderInner: '#5e3c1b',
      headerColor: '#1c2f4e',
      yearColor: '#2c1e12',
      shadowColor: 'rgba(255, 246, 228, 0.38)',
      accentColor: '#b58425',
    };
  }
  if (year < 2020) {
    // 2000–2019 cool blue-grey granite with UCSD Navy & Gold
    return {
      baseFill: '#b8bec4',
      speckleDark: 'rgba(38, 48, 58, 0.25)',
      speckleLight: 'rgba(240, 246, 252, 0.30)',
      borderOuter: '#b8891e',
      borderInner: '#182b49',
      headerColor: '#122644',
      yearColor: '#0e1d35',
      shadowColor: 'rgba(240, 246, 255, 0.36)',
      accentColor: '#c69214',
    };
  }
  // 2020–2026 modern bronze-inlaid dark charcoal slate
  return {
    baseFill: '#3b4047',
    speckleDark: 'rgba(18, 22, 26, 0.38)',
    speckleLight: 'rgba(148, 160, 174, 0.22)',
    borderOuter: '#d4a330',
    borderInner: '#9e7720',
    headerColor: '#e5e9f0',
    yearColor: '#f3c64f',
    shadowColor: 'rgba(10, 12, 16, 0.65)',
    accentColor: '#d4a330',
  };
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawMiniTrident(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  color: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.0;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Center tine + shaft
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(0, 10);
  ctx.stroke();

  // Outer curved tines
  ctx.beginPath();
  ctx.moveTo(-7, -7);
  ctx.quadraticCurveTo(-7, 1, 0, 2);
  ctx.quadraticCurveTo(7, 1, 7, -7);
  ctx.stroke();

  // Spear tips
  for (const tx of [-7, 0, 7]) {
    const ty = tx === 0 ? -11.5 : -8.5;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx - 1.8, ty + 3.2);
    ctx.lineTo(tx + 1.8, ty + 3.2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function createClassStonesAtlas(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_W;
  canvas.height = ATLAS_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to create 2D canvas for Ridge Walk class stones atlas.');
  }

  ctx.fillStyle = '#4e4c49';
  ctx.fillRect(0, 0, ATLAS_W, ATLAS_H);

  const rng = mulberry32(19682026);

  for (let i = 0; i < STONE_COUNT; i++) {
    const year = FIRST_CLASS_YEAR + i;
    const col = i % ATLAS_COLS;
    const row = Math.floor(i / ATLAS_COLS);
    const ox = col * TILE_W;
    const oy = row * TILE_H;
    const theme = getDecadeStoneTheme(year);

    ctx.save();
    ctx.beginPath();
    ctx.rect(ox, oy, TILE_W, TILE_H);
    ctx.clip();

    // Base stone fill
    ctx.fillStyle = theme.baseFill;
    ctx.fillRect(ox, oy, TILE_W, TILE_H);

    // Subtle stone sheen gradient
    const grad = ctx.createLinearGradient(ox, oy, ox + TILE_W, oy + TILE_H);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
    grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.0)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0.12)');
    ctx.fillStyle = grad;
    ctx.fillRect(ox, oy, TILE_W, TILE_H);

    // Deterministic granite / terrazzo mineral grain
    for (let s = 0; s < 140; s++) {
      const sx = ox + rng() * TILE_W;
      const sy = oy + rng() * TILE_H;
      const sz = 0.9 + rng() * 1.8;
      ctx.fillStyle = s % 2 === 0 ? theme.speckleDark : theme.speckleLight;
      ctx.fillRect(sx, sy, sz, sz);
    }

    // Outer double bronze / gold engraved frame
    ctx.strokeStyle = theme.borderOuter;
    ctx.lineWidth = 4;
    drawRoundedRectPath(ctx, ox + 7, oy + 6, TILE_W - 14, TILE_H - 12, 8);
    ctx.stroke();

    ctx.strokeStyle = theme.borderInner;
    ctx.lineWidth = 1.6;
    drawRoundedRectPath(ctx, ox + 13, oy + 12, TILE_W - 26, TILE_H - 24, 5);
    ctx.stroke();

    // Corner bronze rosette pins
    ctx.fillStyle = theme.accentColor;
    for (const [rx, ry] of [
      [ox + 19, oy + 18],
      [ox + TILE_W - 19, oy + 18],
      [ox + 19, oy + TILE_H - 18],
      [ox + TILE_W - 19, oy + TILE_H - 18],
    ]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Top Trident emblems flanking "UC SAN DIEGO"
    drawMiniTrident(ctx, ox + 42, oy + 32, 0.72, theme.accentColor);
    drawMiniTrident(ctx, ox + TILE_W - 42, oy + 32, 0.72, theme.accentColor);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Header: UC SAN DIEGO
    ctx.font = 'bold 15px Georgia, "Times New Roman", serif';
    ctx.fillStyle = theme.shadowColor;
    ctx.fillText('UC SAN DIEGO', ox + TILE_W * 0.5, oy + 34.5);
    ctx.fillStyle = theme.headerColor;
    ctx.fillText('UC SAN DIEGO', ox + TILE_W * 0.5, oy + 33.5);

    // Engraved divider rule
    ctx.strokeStyle = theme.accentColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ox + 38, oy + 49);
    ctx.lineTo(ox + TILE_W - 38, oy + 49);
    ctx.stroke();

    // Centerpiece: CLASS OF YYYY
    const label = `CLASS OF ${year}`;
    ctx.font = 'bold 26px Georgia, "Times New Roman", serif';
    ctx.fillStyle = theme.shadowColor;
    ctx.fillText(label, ox + TILE_W * 0.5, oy + 76.5);
    ctx.fillStyle = theme.yearColor;
    ctx.fillText(label, ox + TILE_W * 0.5, oy + 75);

    // Subtle lower Ridge Walk inscription
    ctx.font = 'bold 10px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = theme.accentColor;
    ctx.fillText('RIDGE WALK • SENIOR CLASS STONE', ox + TILE_W * 0.5, oy + 104);

    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function sampleRidgeWalkPlacements(ridgeWalk: PathSpec): StonePlacementSample[] {
  const worldPts = ridgeWalk.points.map((pt) => geoToWorld(pt, 0));
  if (worldPts.length < 2) return [];

  const cumArc: number[] = [0];
  for (let i = 1; i < worldPts.length; i++) {
    const segLen = Math.hypot(
      worldPts[i].x - worldPts[i - 1].x,
      worldPts[i].z - worldPts[i - 1].z
    );
    cumArc.push(cumArc[i - 1] + segLen);
  }

  const totalLen = cumArc[cumArc.length - 1];
  if (totalLen < 10) return [];

  const startArc = Math.min(SPAN_START_ARC_M, totalLen * 0.2);
  const endArc = Math.min(SPAN_END_ARC_M, totalLen - 8);
  const spanLen = Math.max(1, endArc - startArc);

  const placements: StonePlacementSample[] = [];
  let segIdx = 0;

  for (let i = 0; i < STONE_COUNT; i++) {
    const t = STONE_COUNT > 1 ? i / (STONE_COUNT - 1) : 0;
    const targetArc = startArc + t * spanLen;

    while (segIdx < cumArc.length - 2 && cumArc[segIdx + 1] < targetArc) {
      segIdx++;
    }

    const segStartArc = cumArc[segIdx];
    const segEndArc = cumArc[segIdx + 1];
    const segSpan = Math.max(1e-5, segEndArc - segStartArc);
    const localT = THREE.MathUtils.clamp((targetArc - segStartArc) / segSpan, 0, 1);

    const a = worldPts[segIdx];
    const b = worldPts[segIdx + 1];
    const x = a.x + (b.x - a.x) * localT;
    const z = a.z + (b.z - a.z) * localT;

    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    const tx = dx / len;
    const tz = dz / len;
    const yaw = Math.atan2(tx, tz);

    // Sample terrain across the plaque footprint to align smoothly with local slope
    const halfL = PLAQUE_LENGTH * 0.5;
    const halfW = PLAQUE_WIDTH * 0.5;
    const yCenter = sampleElevation(x, z);
    const yFront = sampleElevation(x + tx * halfL, z + tz * halfL);
    const yBack = sampleElevation(x - tx * halfL, z - tz * halfL);
    // Left vector when facing (tx, tz) is (tz, -tx); right vector is (-tz, tx)
    const yLeft = sampleElevation(x + tz * halfW, z - tx * halfW);
    const yRight = sampleElevation(x - tz * halfW, z + tx * halfW);

    const groundY = Math.max(yCenter, 0.25 * (yFront + yBack + yLeft + yRight));
    const y = groundY + PLAQUE_Y_OFFSET;

    const localZ = new THREE.Vector3(tx * PLAQUE_LENGTH, yFront - yBack, tz * PLAQUE_LENGTH).normalize();
    const approxLeft = new THREE.Vector3(tz * PLAQUE_WIDTH, yLeft - yRight, -tx * PLAQUE_WIDTH).normalize();
    const localY = new THREE.Vector3().crossVectors(localZ, approxLeft).normalize();
    const localX = new THREE.Vector3().crossVectors(localY, localZ).normalize();

    placements.push({
      year: FIRST_CLASS_YEAR + i,
      x,
      y,
      z,
      tx,
      tz,
      yaw,
      localX,
      localY,
      localZ,
    });
  }

  return placements;
}

function buildMergedPlaquesGeometry(placements: StonePlacementSample[]): THREE.BufferGeometry {
  const count = placements.length;
  const positions = new Float32Array(count * 4 * 3);
  const normals = new Float32Array(count * 4 * 3);
  const uvs = new Float32Array(count * 4 * 2);
  const indices: number[] = [];

  const halfW = PLAQUE_WIDTH * 0.5;
  const halfL = PLAQUE_LENGTH * 0.5;

  // Pad 1.5px inside each atlas cell to prevent mipmap bleed from neighbors
  const padU = 1.5 / ATLAS_W;
  const padV = 1.5 / ATLAS_H;

  const pA = new THREE.Vector3();
  const pB = new THREE.Vector3();
  const pC = new THREE.Vector3();
  const pD = new THREE.Vector3();

  for (let i = 0; i < count; i++) {
    const s = placements[i];
    const col = i % ATLAS_COLS;
    const row = Math.floor(i / ATLAS_COLS);

    const u0 = (col * TILE_W) / ATLAS_W + padU;
    const u1 = ((col + 1) * TILE_W) / ATLAS_W - padU;
    const v1 = 1 - (row * TILE_H) / ATLAS_H - padV;
    const v0 = 1 - ((row + 1) * TILE_H) / ATLAS_H + padV;

    // A: Top-Left (+halfW * localX, +halfL * localZ), B: Top-Right, C: Bottom-Right, D: Bottom-Left
    pA.set(s.x, s.y, s.z).addScaledVector(s.localX, halfW).addScaledVector(s.localZ, halfL);
    pB.set(s.x, s.y, s.z).addScaledVector(s.localX, -halfW).addScaledVector(s.localZ, halfL);
    pC.set(s.x, s.y, s.z).addScaledVector(s.localX, -halfW).addScaledVector(s.localZ, -halfL);
    pD.set(s.x, s.y, s.z).addScaledVector(s.localX, halfW).addScaledVector(s.localZ, -halfL);

    const vBase = i * 4;
    const posOff = vBase * 3;
    positions[posOff + 0] = pA.x;
    positions[posOff + 1] = pA.y;
    positions[posOff + 2] = pA.z;
    positions[posOff + 3] = pB.x;
    positions[posOff + 4] = pB.y;
    positions[posOff + 5] = pB.z;
    positions[posOff + 6] = pC.x;
    positions[posOff + 7] = pC.y;
    positions[posOff + 8] = pC.z;
    positions[posOff + 9] = pD.x;
    positions[posOff + 10] = pD.y;
    positions[posOff + 11] = pD.z;

    for (let k = 0; k < 4; k++) {
      normals[posOff + k * 3 + 0] = s.localY.x;
      normals[posOff + k * 3 + 1] = s.localY.y;
      normals[posOff + k * 3 + 2] = s.localY.z;
    }

    const uvOff = vBase * 2;
    uvs[uvOff + 0] = u0;
    uvs[uvOff + 1] = v1;
    uvs[uvOff + 2] = u1;
    uvs[uvOff + 3] = v1;
    uvs[uvOff + 4] = u1;
    uvs[uvOff + 5] = v0;
    uvs[uvOff + 6] = u0;
    uvs[uvOff + 7] = v0;

    // Counter-clockwise when viewed from +localY (upward normal)
    indices.push(vBase, vBase + 3, vBase + 1);
    indices.push(vBase + 3, vBase + 2, vBase + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Builds UCSD's Ridge Walk Graduation Stones (Senior Class Stones 1968–2026)
 * embedded flush along the centerline of the Muir–Sixth–Marshall Ridge Walk spine.
 * Renders in 2 draw calls total (1 InstancedMesh for granite bevel frames + 1 merged Mesh
 * using a 2048x1024 engraved plaque atlas) with no colliders so the player walks over them.
 */
export function buildRidgeWalkGraduationStones(
  paths: PathSpec[],
  outDisposables?: RidgeWalkStoneDisposables
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'ucsd_ridge_walk_graduation_stones';

  const ridgeWalk = paths.find((p) => p.id === 'ridge_walk');
  if (!ridgeWalk) return group;

  const placements = sampleRidgeWalkPlacements(ridgeWalk);
  if (placements.length === 0) return group;

  // 1. Granite bevel border frames (InstancedMesh)
  const frameGeo = new THREE.BoxGeometry(FRAME_WIDTH, FRAME_HEIGHT, FRAME_LENGTH);
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x4e4c49,
    roughness: 0.85,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const frameInst = new THREE.InstancedMesh(frameGeo, frameMat, placements.length);
  frameInst.name = 'ridge_walk_stone_frames';
  frameInst.receiveShadow = true;

  const basisMat = new THREE.Matrix4();
  const centerDrop = PLAQUE_Y_OFFSET - (FRAME_TOP_Y_OFFSET - FRAME_HEIGHT * 0.5);

  for (let i = 0; i < placements.length; i++) {
    const s = placements[i];
    basisMat.makeBasis(s.localX, s.localY, s.localZ);
    basisMat.setPosition(
      s.x - s.localY.x * centerDrop,
      s.y - s.localY.y * centerDrop,
      s.z - s.localY.z * centerDrop
    );
    frameInst.setMatrixAt(i, basisMat);
  }
  frameInst.instanceMatrix.needsUpdate = true;

  // 2. Merged engraved Class Stone plaques sharing a single 2048x1024 atlas
  const atlasTex = createClassStonesAtlas();
  const plaqueGeo = buildMergedPlaquesGeometry(placements);
  const plaqueMat = new THREE.MeshStandardMaterial({
    map: atlasTex,
    roughness: 0.62,
    metalness: 0.14,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });

  const plaqueMesh = new THREE.Mesh(plaqueGeo, plaqueMat);
  plaqueMesh.name = 'ridge_walk_stone_plaques';
  plaqueMesh.receiveShadow = true;

  group.add(frameInst, plaqueMesh);

  if (outDisposables) {
    outDisposables.textures?.push(atlasTex);
    outDisposables.materials?.push(frameMat, plaqueMat);
    outDisposables.geometries?.push(frameGeo, plaqueGeo);
  }

  return group;
}
