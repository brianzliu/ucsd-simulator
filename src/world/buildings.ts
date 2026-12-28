import { makeSurfaceProcedural, SURFACE_TEXTURE_MEAN } from '../engine/proceduralSurface';
import { buildNorthCampusLandscape } from './northCampusLandscape';
import { isNorthCampusCorridor } from './northCampusSpines';
import { SIXTH_SOCIAL_SCIENCES_ALIAS } from './buildingMeshes/northCampusSurvey';
import { siteBehind } from '../interiors/sites';
import * as THREE from 'three';
import { GEISEL_APPROACH_RECIPE, GEISEL_EAST_BRIDGE, GEISEL_EAST_BRIDGE_Y, GEISEL_WEST_BRIDGE } from './geiselSite';
import { buildCourtGlass, buildSouthEntrance } from './geiselEntrance';
import { buildGeiselForumDetails } from './geiselForumDetails';
import { buildGeiselTower } from './geiselTower';
import type { DoorPortalSpec,
  ArchitecturalStyle,
  BuildingSpec,
  ColliderBox,
  DistrictId,
  DoorPortalWorld,
  GeoCoord,
  PathSpec,
  PathSurface,
} from '../types/world';
import { makeLibraryWalkConcrete, type UcsdTextureSet } from '../engine/textures';
import { buildGuideway } from './guideway';
import { geoToWorld } from './projection';
import { sampleBaseElevation, sampleElevation } from './terrain';
import { ROOF_Y } from '../interiors/fallen_star/house';
import { buildJacobsWithFallenStar, buildLandmarkBuilding } from './landmarks';
import { buildPriceWestCourtyard } from './priceCenterWest';
import { buildRecipeParts, recipeForBuilding } from './buildingPipeline/runtime';
import { placeSurveyMesh, type LoadedSurveyMesh } from './buildingMeshes/runtime';
import { roadNetwork } from './roadNetwork';
import { buildRoadSurfaces } from './roadSurface';
import type { BuildingDraft } from './buildingPipeline/recipe';
import {
  addWarrenResearchFacade,
  buildingCourtyardHole,
  cmrrUpperTiers,
  isWarrenResearchBuilding,
  warrenResearchGroundHeight,
} from './warrenResearch';
import { provenanceSpan, tagColliders, tagSource } from './provenance';
import { OSM_PATHS } from './osmPaths';
import { isStoneWalk, walkNetwork } from './walkSurface';
import { clipOutsideMarshallFlights } from './marshallStairs';
import { districtFacade } from './districts';
import { PIER_DECK_Y } from './districts/sio/pierLine';
import { createFacadeContext, DistrictMaterials } from './districts/facadeKit';
import { buildLibraryWalkDentils, buildLibraryWalkGrounds, type LibraryWalkDetail } from './libraryWalk';

export interface BuildingsBuildResult {
  group: THREE.Group;
  colliders: ColliderBox[];
  portals: DoorPortalWorld[];
  emissiveMaterials: THREE.MeshStandardMaterial[];
  animatedCallbacks: Array<(t: number) => void>;
}

const UP_AXIS = new THREE.Vector3(0, 1, 0);


const repeatedTexCache = new Map<string, THREE.CanvasTexture>();

function getRepeatedTex(tex: THREE.CanvasTexture, rx: number, ry: number): THREE.CanvasTexture {
  if (rx === 1 && ry === 1) return tex;
  const key = `${tex.uuid}_${rx}x${ry}`;
  const cached = repeatedTexCache.get(key);
  if (cached) return cached;
  const cloned = tex.clone();
  cloned.repeat.set(rx, ry);
  cloned.needsUpdate = true;
  repeatedTexCache.set(key, cloned);
  return cloned;
}

function getBaseElevation(spec: BuildingSpec, wx: number, wz: number): number {
  if (spec.landmarkKind === 'scripps_pier') {
    return PIER_DECK_Y;
  }
  return sampleElevation(wx, wz);
}

/**
 * Shared material cache across all procedural and OSM polygon buildings.
 * Caches by (style, primaryColor, accentColor, glassColor, storiesBucket) to keep draw calls & VRAM lean.
 */
interface BuildingMaterialCache {
  wallMatCache: Map<string, THREE.MeshStandardMaterial>;
  windowMatCache: Map<string, THREE.MeshStandardMaterial>;
  accentMatCache: Map<string, THREE.MeshStandardMaterial>;
  roofMatCache: Map<string, THREE.MeshStandardMaterial>;
  concreteMat: THREE.MeshStandardMaterial;
  roofMat: THREE.MeshStandardMaterial;
  solarPanelMat: THREE.MeshStandardMaterial;
  unitBoxGeo: THREE.BoxGeometry;
  emissiveList: THREE.MeshStandardMaterial[];
}

function createBuildingMaterialCache(
  textures: UcsdTextureSet,
  emissiveList: THREE.MeshStandardMaterial[]
): BuildingMaterialCache {
  const concreteMat = new THREE.MeshStandardMaterial({
    map: getRepeatedTex(textures.boardFormedConcrete, 2, 2),
    color: 0xbcb6aa,
    roughness: 0.88,
  });
  const roofMat = makeSurfaceProcedural(new THREE.MeshStandardMaterial({
    color: 0xa6a198,
    roughness: 0.92,
    metalness: 0.02,
  }), 'hard', SURFACE_TEXTURE_MEAN.sidewalkConcrete);
  const solarPanelMat = new THREE.MeshStandardMaterial({
    color: 0x1b2e4b,
    roughness: 0.24,
    metalness: 0.65,
  });
  return {
    wallMatCache: new Map(),
    windowMatCache: new Map(),
    accentMatCache: new Map(),
    roofMatCache: new Map(),
    concreteMat,
    roofMat,
    solarPanelMat,
    unitBoxGeo: new THREE.BoxGeometry(1, 1, 1),
    emissiveList,
  };
}

function getSharedWindowMaterial(
  style: ArchitecturalStyle,
  stories: number,
  width: number,
  textures: UcsdTextureSet,
  cache: BuildingMaterialCache,
  glassColor?: number,
  worldUv = false
): THREE.MeshStandardMaterial {
  const useBronze = style === 'brutalist' || style === 'midcentury_modern';
  const rx = worldUv ? 1 : Math.min(8, Math.max(1, Math.round(width / 10)));
  const ry = worldUv ? 1 : Math.min(6, Math.max(1, Math.round(stories / 2)));
  const colorHex = (glassColor ?? 0xffffff).toString(16);
  const key = `${useBronze ? 'bronze' : 'modern'}_${colorHex}_${rx}x${ry}`;

  const existing = cache.windowMatCache.get(key);
  if (existing) return existing;

  const albedo = useBronze
    ? getRepeatedTex(textures.darkBronzeGlass, rx, ry)
    : getRepeatedTex(textures.modernGlassCurtain, rx, ry);
  const emissiveMap = useBronze
    ? getRepeatedTex(textures.darkBronzeGlassEmissive, rx, ry)
    : getRepeatedTex(textures.modernGlassCurtainEmissive, rx, ry);

  const mat = new THREE.MeshStandardMaterial({
    map: albedo,
    emissiveMap,
    color: glassColor ?? 0xffffff,
    emissive: new THREE.Color(useBronze ? 0xffcf82 : 0xffe4b5),
    emissiveIntensity: 0.05,
    roughness: 0.16,
    metalness: 0.52,
  });
  cache.windowMatCache.set(key, mat);
  cache.emissiveList.push(mat);
  return mat;
}

function getSharedWallMaterial(
  style: ArchitecturalStyle,
  district: DistrictId,
  primaryColor: number,
  stories: number,
  width: number,
  height: number,
  textures: UcsdTextureSet,
  cache: BuildingMaterialCache,
  worldUv = false,
  facadeTexture?: BuildingSpec['facadeTexture']
): THREE.MeshStandardMaterial {
  const storiesBucket = worldUv ? 0 : Math.min(4, Math.max(1, Math.ceil(stories / 3)));
  const rx = worldUv ? 1 : Math.min(6, Math.max(1, Math.round(width / 16)));
  const ry = worldUv ? 1 : Math.min(6, Math.max(1, Math.round(height / 10)));
  const isSixthTimber = district === 'sixth' && style === 'residential_tower';
  const key = `${facadeTexture ?? (isSixthTimber ? 'sixth_res' : style)}_${primaryColor.toString(16)}_${storiesBucket}_${rx}x${ry}`;

  const existing = cache.wallMatCache.get(key);
  if (existing) return existing;

  let mat: THREE.MeshStandardMaterial;
  if (facadeTexture) {
    const map = getRepeatedTex(textures[facadeTexture], rx, ry);
    mat = new THREE.MeshStandardMaterial({
      map,
      bumpMap: map,
      bumpScale: 0.016,
      roughness: 0.88,
    });
  } else if (isSixthTimber) {
    mat = new THREE.MeshStandardMaterial({
      map: getRepeatedTex(textures.sixthTimberTeal, rx, ry),
      color: primaryColor,
      roughness: 0.78,
      metalness: 0.06,
    });
  } else {
    switch (style) {
      case 'brutalist':
      case 'midcentury_modern':
        mat = new THREE.MeshStandardMaterial({
          map: getRepeatedTex(textures.boardFormedConcrete, rx, ry),
          color: primaryColor,
          roughness: 0.88,
          metalness: 0.04,
        });
        break;
      case 'stucco_modern':
        mat = new THREE.MeshStandardMaterial({
          map: getRepeatedTex(textures.tanStucco, rx, ry),
          color: primaryColor,
          roughness: 0.9,
          metalness: 0.02,
        });
        break;
      case 'coastal_wood':
        mat = new THREE.MeshStandardMaterial({
          map: getRepeatedTex(textures.sixthTimberTeal, rx, ry),
          color: primaryColor,
          roughness: 0.8,
          metalness: 0.05,
        });
        break;
      case 'athletic_metal':
        mat = new THREE.MeshStandardMaterial({
          color: primaryColor,
          roughness: 0.42,
          metalness: 0.6,
        });
        break;
      case 'glass_tech':
      case 'residential_tower':
      default:
        mat = new THREE.MeshStandardMaterial({
          map: getRepeatedTex(textures.tanStucco, rx, ry),
          color: primaryColor,
          roughness: 0.84,
          metalness: 0.05,
        });
        break;
    }
  }

  cache.wallMatCache.set(key, mat);
  return mat;
}

function getSharedAccentMaterial(
  accentColor: number,
  cache: BuildingMaterialCache
): THREE.MeshStandardMaterial {
  const key = accentColor.toString(16);
  const existing = cache.accentMatCache.get(key);
  if (existing) return existing;

  const mat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.52,
    metalness: 0.25,
  });
  cache.accentMatCache.set(key, mat);
  return mat;
}

/**
 * Shared satellite-tinted roof material (quantized to 5-bit buckets so 750+ buildings share ~20 materials).
 */
function getSharedRoofMaterial(
  spec: BuildingSpec,
  _textures: UcsdTextureSet,
  cache: BuildingMaterialCache
): THREE.MeshStandardMaterial {
  if (spec.roofColor === undefined) return cache.roofMat;
  const r = ((spec.roofColor >> 16) & 0xff) & 0xe0;
  const g = ((spec.roofColor >> 8) & 0xff) & 0xe0;
  const b = (spec.roofColor & 0xff) & 0xe0;
  const qHex = (r << 16) | (g << 8) | b;
  const kind = spec.roofKind ?? 'gravel';
  const key = `${kind}_${qHex.toString(16)}`;
  const existing = cache.roofMatCache.get(key);
  if (existing) return existing;

  const mat = makeSurfaceProcedural(new THREE.MeshStandardMaterial({
    color: qHex,
    roughness: kind === 'terracotta' ? 0.84 : kind === 'membrane' ? 0.78 : 0.92,
    metalness: kind === 'solar' ? 0.14 : 0.02,
  }), 'hard', SURFACE_TEXTURE_MEAN.sidewalkConcrete);
  cache.roofMatCache.set(key, mat);
  return mat;
}

function addRooftopSolarArray(
  group: THREE.Group,
  spec: BuildingSpec,
  cache: BuildingMaterialCache,
  insideCheck?: (lx: number, lz: number) => boolean
): void {
  if (!spec.hasSolarArray || spec.height < 2.2 || spec.width < 11 || spec.depth < 11) return;
  const rows = spec.depth >= 24 ? 2 : 1;
  const cols = spec.width >= 26 ? 2 : 1;
  const panelW = Math.min(8.5, Math.max(3.6, spec.width * 0.24));
  const panelD = Math.min(4.2, Math.max(2.2, spec.depth * 0.16));

  for (let r = 0; r < rows; r++) {
    const rz = rows === 1 ? spec.depth * 0.18 : (r === 0 ? -spec.depth * 0.2 : spec.depth * 0.22);
    for (let c = 0; c < cols; c++) {
      const rx = cols === 1 ? -spec.width * 0.16 : (c === 0 ? -spec.width * 0.22 : spec.width * 0.22);
      if (insideCheck && !insideCheck(rx, rz)) continue;
      const panel = new THREE.Mesh(cache.unitBoxGeo, cache.solarPanelMat);
      panel.scale.set(panelW, 0.14, panelD);
      panel.position.set(rx, spec.height + 0.42, rz);
      panel.rotation.x = 0.21;
      group.add(panel);
    }
  }
}

function computeMinCornerElevation(
  worldPoints: ReadonlyArray<{ x: number; z: number }>,
  baseY: number
): number {
  let minY = baseY;
  for (let i = 0; i < worldPoints.length; i++) {
    const y = sampleElevation(worldPoints[i].x, worldPoints[i].z);
    if (y < minY) minY = y;
  }
  return minY;
}

function pointInPolygon2D(px: number, pz: number, poly: ReadonlyArray<{ x: number; z: number }>): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const zi = poly[i].z;
    const xj = poly[j].x;
    const zj = poly[j].z;
    const intersect = zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function polygonArea2D(poly: ReadonlyArray<{ x: number; z: number }>): number {
  let area = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    area += a.x * b.z - b.x * a.z;
  }
  return Math.abs(area) * 0.5;
}

/**
 * Re-projects ExtrudeGeometry UVs into consistent world-meter coordinates
 * so shared cached textures tile uniformly on any polygon footprint.
 */
function applyWorldBoxUVs(geo: THREE.BufferGeometry, uScale: number, vScale: number): void {
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  if (!pos || !norm || !uv) return;

  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const nx = norm.getX(i);
    const ny = norm.getY(i);
    const nz = norm.getZ(i);

    if (Math.abs(ny) > 0.5) {
      uv.setXY(i, px / 16, pz / 16);
    } else {
      const horiz = Math.abs(nx) > Math.abs(nz) ? pz : px;
      uv.setXY(i, horiz / uScale, py / vScale);
    }
  }
  uv.needsUpdate = true;
}

/**
 * Builds a single merged BufferGeometry of horizontal perimeter ribbons
 * offset outward along each polygon edge normal (works on arbitrary concave footprints).
 */
function createPerimeterBandsGeometry(
  ccwPoly: ReadonlyArray<{ x: number; z: number }>,
  bands: ReadonlyArray<{ yBottom: number; yTop: number }>,
  outwardOffset: number,
  uTileMeters = 14,
  vStart = 0,
  vEnd = 0.25,
  bayWidth?: number,
  shouldIncludeEdge?: (x: number, z: number) => boolean
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vertOffset = 0;

  for (let i = 0; i < ccwPoly.length; i++) {
    const a = ccwPoly[i];
    const b = ccwPoly[(i + 1) % ccwPoly.length];
    if (shouldIncludeEdge && !shouldIncludeEdge((a.x + b.x) / 2, (a.z + b.z) / 2)) continue;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const segLen = Math.hypot(dx, dz);
    if (segLen < 0.2) continue;

    // Outward normal in XZ for a ring that is CCW in (x, -z)
    const nx = -dz / segLen;
    const nz = dx / segLen;

    const ax = a.x + nx * outwardOffset;
    const az = a.z + nz * outwardOffset;
    const bx = b.x + nx * outwardOffset;
    const bz = b.z + nz * outwardOffset;
    const bayCount = bayWidth ? Math.round(segLen / bayWidth) : 1;
    const inset = bayWidth ? 0.18 : 0;
    for (let bay = 0; bay < bayCount; bay++) {
      const from = (bay + inset) / bayCount;
      const to = (bay + 1 - inset) / bayCount;
      const x0 = THREE.MathUtils.lerp(ax, bx, from);
      const z0 = THREE.MathUtils.lerp(az, bz, from);
      const x1 = THREE.MathUtils.lerp(ax, bx, to);
      const z1 = THREE.MathUtils.lerp(az, bz, to);
      const uMax = bayWidth ? 1 : Math.max(0.25, segLen / uTileMeters);

      for (const { yBottom, yTop } of bands) {
        positions.push(x0, yBottom, z0, x1, yBottom, z1, x1, yTop, z1, x0, yTop, z0);
        normals.push(nx, 0, nz, nx, 0, nz, nx, 0, nz, nx, 0, nz);
        uvs.push(0, vStart, uMax, vStart, uMax, vEnd, 0, vEnd);
        indices.push(vertOffset, vertOffset + 1, vertOffset + 2, vertOffset, vertOffset + 2, vertOffset + 3);
        vertOffset += 4;
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Builds a single merged BufferGeometry of 3D vertical facade pilasters / sunshade fins
 * along polygon walls for named campus buildings so facades cast architectural shadows.
 */
function createPerimeterPilastersGeometry(
  ccwPoly: ReadonlyArray<{ x: number; z: number }>,
  yBottom: number,
  yTop: number,
  spacingMeters: number,
  finWidth: number,
  finDepth: number
): THREE.BufferGeometry | null {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vOff = 0;

  const pushQuad = (
    x0: number, y0: number, z0: number,
    x1: number, y1: number, z1: number,
    x2: number, y2: number, z2: number,
    x3: number, y3: number, z3: number,
    nx: number, ny: number, nz: number
  ) => {
    positions.push(x0, y0, z0, x1, y1, z1, x2, y2, z2, x3, y3, z3);
    normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    indices.push(vOff, vOff + 1, vOff + 2, vOff, vOff + 2, vOff + 3);
    vOff += 4;
  };

  for (let i = 0; i < ccwPoly.length; i++) {
    const a = ccwPoly[i];
    const b = ccwPoly[(i + 1) % ccwPoly.length];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const segLen = Math.hypot(dx, dz);
    if (segLen < spacingMeters * 1.4) continue;

    const tx = dx / segLen;
    const tz = dz / segLen;
    const nx = -tz;
    const nz = tx;
    const count = Math.min(24, Math.floor(segLen / spacingMeters));
    const hw = finWidth * 0.5;

    for (let k = 1; k < count; k++) {
      const dist = (k / count) * segLen;
      const cx = a.x + tx * dist;
      const cz = a.z + tz * dist;

      // Inner corners (slightly inside wall to avoid Z-gap) and outer fin face
      const ix0 = cx - tx * hw + nx * 0.01;
      const iz0 = cz - tz * hw + nz * 0.01;
      const ix1 = cx + tx * hw + nx * 0.01;
      const iz1 = cz + tz * hw + nz * 0.01;
      const ox0 = cx - tx * hw + nx * finDepth;
      const oz0 = cz - tz * hw + nz * finDepth;
      const ox1 = cx + tx * hw + nx * finDepth;
      const oz1 = cz + tz * hw + nz * finDepth;

      // Front face (+normal)
      pushQuad(ox0, yBottom, oz0, ox1, yBottom, oz1, ox1, yTop, oz1, ox0, yTop, oz0, nx, 0, nz);
      // Left side (-tangent)
      pushQuad(ix0, yBottom, iz0, ox0, yBottom, oz0, ox0, yTop, oz0, ix0, yTop, iz0, -tx, 0, -tz);
      // Right side (+tangent)
      pushQuad(ox1, yBottom, oz1, ix1, yBottom, iz1, ix1, yTop, iz1, ox1, yTop, oz1, tx, 0, tz);
    }
  }

  if (indices.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Generates tight OBB ColliderBox(es) matching an arbitrary polygon footprint.
 * Uses 1 OBB for near-rectangular shapes and merged OBB grid strips for L/U/courtyard shapes.
 */
function buildPolygonColliders(
  spec: BuildingSpec,
  wp: { x: number; z: number },
  baseY: number,
  relPts: ReadonlyArray<{ x: number; z: number }>,
  plinthBottomLocalY: number,
  relHole?: ReadonlyArray<{ x: number; z: number }>,
): ColliderBox[] {
  const rotY = THREE.MathUtils.degToRad(spec.rotationDeg);
  const h = spec.height;
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);

  // Transform footprint into OBB-local frame so asymmetric centroids align with true OBB bounds
  const localPoly = relPts.map((p) => ({
    x: p.x * c - p.z * s,
    z: p.x * s + p.z * c,
  }));
  const localHole = relHole?.map((p) => ({
    x: p.x * c - p.z * s,
    z: p.x * s + p.z * c,
  }));

  let minLx = Infinity;
  let maxLx = -Infinity;
  let minLz = Infinity;
  let maxLz = -Infinity;
  for (let i = 0; i < localPoly.length; i++) {
    const lp = localPoly[i];
    if (lp.x < minLx) minLx = lp.x;
    if (lp.x > maxLx) maxLx = lp.x;
    if (lp.z < minLz) minLz = lp.z;
    if (lp.z > maxLz) maxLz = lp.z;
  }

  const localW = Math.max(2, maxLx - minLx);
  const localD = Math.max(2, maxLz - minLz);
  const localCx = (minLx + maxLx) * 0.5;
  const localCz = (minLz + maxLz) * 0.5;
  const obbCenterWorldX = wp.x + localCx * c + localCz * s;
  const obbCenterWorldZ = wp.z - localCx * s + localCz * c;

  const boxBottomWorld = baseY + plinthBottomLocalY;
  const boxTopWorld = baseY + h;
  const cy = (boxBottomWorld + boxTopWorld) * 0.5;
  const halfH = (boxTopWorld - boxBottomWorld) * 0.5;

  const isLowPlazaDeck = h <= 0.45;
  const obbArea = Math.max(1, localW * localD);
  const polyArea = polygonArea2D(relPts);
  const fillRatio = polyArea / obbArea;
  const tightCourtyard = spec.id === 'price_center_west';

  if (!localHole && !tightCourtyard && (fillRatio >= 0.76 || relPts.length <= 5)) {
    return [
      {
        id: `${spec.id}_collider`,
        cx: obbCenterWorldX,
        cy,
        cz: obbCenterWorldZ,
        halfW: localW * 0.5,
        halfH,
        halfD: localD * 0.5,
        rotY,
        walkableTop: isLowPlazaDeck,
        tag: spec.id,
      },
    ];
  }

  // Fine cells keep wall colliders within ~1 m of the footprint, so narrow
  // mapped sidewalks that run beside a facade stay walkable.
  const cellTarget = tightCourtyard ? 1 : 1.8;
  const maxDivisions = tightCourtyard ? 128 : 48;
  const cols = THREE.MathUtils.clamp(Math.round(localW / cellTarget), 3, maxDivisions);
  const rows = THREE.MathUtils.clamp(Math.round(localD / cellTarget), 3, maxDivisions);
  const cellW = localW / cols;
  const cellD = localD / rows;
  const startX = minLx;
  const startZ = minLz;

  const colliders: ColliderBox[] = [];
  let boxIdx = 0;

  for (let r = 0; r < rows; r++) {
    const zMin = startZ + r * cellD;
    const zMax = zMin + cellD;
    const czLocal = zMin + 0.5 * cellD;
    let runStart = -1;

    for (let col = 0; col <= cols; col++) {
      let filled = false;
      if (col < cols) {
        const xMin = startX + col * cellW;
        const xMax = xMin + cellW;
        const cxLocal = xMin + 0.5 * cellW;
        let hits = 0;
        for (const ox of [-0.38, 0, 0.38]) {
          for (const oz of [-0.38, 0, 0.38]) {
            const sx = cxLocal + ox * cellW;
            const sz = czLocal + oz * cellD;
            if (pointInPolygon2D(sx, sz, localPoly) && (!localHole || !pointInPolygon2D(sx, sz, localHole))) hits++;
          }
        }
        filled = tightCourtyard ? hits > 0 : hits >= 3;
        if (!filled && tightCourtyard) {
          for (let vi = 0; vi < localPoly.length; vi++) {
            const vp = localPoly[vi];
            if (vp.x >= xMin - 0.1 && vp.x <= xMax + 0.1 && vp.z >= zMin - 0.1 && vp.z <= zMax + 0.1) {
              filled = true;
              break;
            }
          }
        }
      }

      if (filled && runStart === -1) {
        runStart = col;
      } else if (!filled && runStart !== -1) {
        const runCols = col - runStart;
        const runHalfW = (runCols * cellW) * 0.5;
        const runCxLocal = startX + (runStart + runCols * 0.5) * cellW;
        const worldCx = wp.x + runCxLocal * c + czLocal * s;
        const worldCz = wp.z - runCxLocal * s + czLocal * c;

        colliders.push({
          id: `${spec.id}_collider_${boxIdx++}`,
          cx: worldCx,
          cy,
          cz: worldCz,
          halfW: runHalfW,
          halfH,
          halfD: cellD * 0.5,
          rotY,
          walkableTop: isLowPlazaDeck,
          tag: spec.id,
        });
        runStart = -1;
      }
    }
  }

  return colliders.length > 0
    ? colliders
    : [
        {
          id: `${spec.id}_collider`,
          cx: obbCenterWorldX,
          cy,
          cz: obbCenterWorldZ,
          halfW: localW * 0.5,
          halfH,
          halfD: localD * 0.5,
          rotY,
          walkableTop: isLowPlazaDeck,
          tag: spec.id,
        },
      ];
}

/**
 * Builds an accurate polygon-extruded building from `spec.footprint` with a deep
 * terrain-aware plinth, continuous window bands, roof parapet, and footprint colliders.
 */
function buildPolygonBuilding(
  spec: BuildingSpec,
  footprint: GeoCoord[],
  partIndex: number,
  baseY: number,
  textures: UcsdTextureSet,
  cache: BuildingMaterialCache,
  isUpperVolume = false,
  roofHeights?: number[],
): { group: THREE.Group; colliders: ColliderBox[] } {
  const group = new THREE.Group();
  group.name = partIndex === 0 ? `building_${spec.id}` : `building_${spec.id}_part_${partIndex}`;
  const wp = geoToWorld(spec.coord, baseY);
  group.position.set(wp.x, baseY, wp.z);

  const worldPts = footprint.map((g) => geoToWorld(g, 0));
  let relPts = worldPts.map((p) => ({ x: p.x - wp.x, z: p.z - wp.z }));

  // Ensure CCW winding in THREE.Shape (x, -z) plane so outward edge normals are consistent
  const shapeVecs = relPts.map((p) => new THREE.Vector2(p.x, -p.z));
  if (THREE.ShapeUtils.isClockWise(shapeVecs)) {
    relPts = relPts.slice().reverse();
    shapeVecs.reverse();
  }
  const shape = new THREE.Shape(shapeVecs);
  const courtyardHole = !isUpperVolume && partIndex === 0 ? buildingCourtyardHole(spec.id) : undefined;
  let relHole: Array<{ x: number; z: number }> | undefined;
  if (courtyardHole && courtyardHole.length >= 3) {
    relHole = courtyardHole.map((g) => geoToWorld(g, 0)).map((p) => ({ x: p.x - wp.x, z: p.z - wp.z }));
    const holeVecs = relHole.map((p) => new THREE.Vector2(p.x, -p.z));
    if (!THREE.ShapeUtils.isClockWise(holeVecs)) {
      relHole.reverse();
      holeVecs.reverse();
    }
    shape.holes.push(new THREE.Path(holeVecs));
  }

  const h = spec.height;
  const minCornerY = computeMinCornerElevation(worldPts, baseY);
  const plinthBottomLocalY = isUpperVolume ? 0 : Math.min(-3.5, minCornerY - baseY - 1.5);
  const plinthTopLocalY = isUpperVolume ? 0 : h <= 0.8 ? Math.min(0.1, h * 0.35) : 0.35;
  const plinthH = plinthTopLocalY - plinthBottomLocalY;

  const wallMat = getSharedWallMaterial(
    spec.style,
    spec.district,
    spec.primaryColor,
    spec.stories,
    spec.width,
    h,
    textures,
    cache,
    true,
    spec.facadeTexture
  );
  const winMat = getSharedWindowMaterial(
    spec.style,
    spec.stories,
    spec.width,
    textures,
    cache,
    spec.glassColor,
    true
  );
  const accentMat = getSharedAccentMaterial(spec.accentColor, cache);

  // 1. Deep terrain-aware foundation plinth
  if (plinthH > 0) {
    const plinthGeo = new THREE.ExtrudeGeometry(shape, { depth: plinthH, bevelEnabled: false });
    plinthGeo.rotateX(-Math.PI / 2);
    plinthGeo.computeVertexNormals();
    applyWorldBoxUVs(plinthGeo, 12, 8);
    const plinthMesh = new THREE.Mesh(plinthGeo, cache.concreteMat);
    plinthMesh.position.y = plinthBottomLocalY;
    group.add(plinthMesh);
  }

  // 2. Main extruded architectural volume (roof cap + wall sides)
  const bodyH = h <= 0.8 ? Math.max(0.2, h - plinthTopLocalY) : Math.max(2.2, h - plinthTopLocalY);
  const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: bodyH, bevelEnabled: false });
  bodyGeo.rotateX(-Math.PI / 2);
  function fitRoof(geometry: THREE.BufferGeometry, roofOnly: boolean) {
    if (!roofHeights) return;
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const y = positions.getY(i);
      if (roofOnly && y < bodyH - 0.01) continue;
      const x = positions.getX(i) + wp.x;
      const z = positions.getZ(i) + wp.z;
      let nearest = 0;
      let distance = Infinity;
      for (const [index, point] of worldPts.entries()) {
        const d = (point.x - x) ** 2 + (point.z - z) ** 2;
        if (d < distance) {
          nearest = index;
          distance = d;
        }
      }
      positions.setY(i, y + roofHeights[nearest] - h);
    }
    positions.needsUpdate = true;
    geometry.computeVertexNormals();
  }
  fitRoof(bodyGeo, true);
  bodyGeo.computeVertexNormals();
  const isGlassTower = spec.style === 'glass_tech';
  const isResearchBuilding = isWarrenResearchBuilding(spec.id);
  const hasAuthoredFacade = isResearchBuilding || spec.id === 'price_center_west';
  const uTile = spec.facadeTexture === 'catalystPanels' ? 12.4 : 14;
  const vTile = spec.facadeTexture === 'catalystPanels' ? 4 * h / spec.stories : isGlassTower ? 15.2 : 10;
  applyWorldBoxUVs(bodyGeo, uTile, vTile);
  const bodyMesh = new THREE.Mesh(
    bodyGeo,
    [getSharedRoofMaterial(spec, textures, cache), isGlassTower ? winMat : wallMat]
  );
  bodyMesh.position.y = plinthTopLocalY;
  group.add(bodyMesh);
  if (isResearchBuilding) addWarrenResearchFacade(group, spec, relPts, winMat, wallMat, isUpperVolume);

  // 3. Continuous window-band ribbons along every story (non-glass-curtain buildings)
  if (!isGlassTower && !hasAuthoredFacade && h >= 4.2) {
    const bandCount = Math.min(Math.max(1, spec.stories), isUpperVolume ? spec.stories : 10);
    const usableH = Math.max(1.5, h - 1.0);
    const storyStep = usableH / bandCount;
    const bandH = Math.min(1.65, Math.max(0.95, storyStep * 0.52));
    const bands: Array<{ yBottom: number; yTop: number }> = [];
    for (let i = 0; i < bandCount; i++) {
      const cy = 0.75 + (i + 0.5) * storyStep;
      bands.push({ yBottom: cy - bandH * 0.5, yTop: cy + bandH * 0.5 });
    }
    const isCurtainWall = (x: number, z: number) =>
      spec.curtainWallZones?.some((zone) => Math.hypot(x - zone.x, z - zone.z) < zone.radius) ?? false;
    const winGeo = createPerimeterBandsGeometry(
      relPts, bands, 0.06, 14, 0, 0.25, spec.windowBayWidth, (x, z) => !isCurtainWall(x, z)
    );
    const winMesh = new THREE.Mesh(winGeo, winMat);
    group.add(winMesh);
    if (spec.curtainWallZones?.length) {
      const curtainGeo = createPerimeterBandsGeometry(
        relPts, [{ yBottom: h * 0.19, yTop: h - 0.85 }], 0.08, 7.5, 0, 1, undefined, isCurtainWall
      );
      if (curtainGeo.index?.count) group.add(new THREE.Mesh(curtainGeo, winMat));
      else curtainGeo.dispose();
    }
  }

  // 3b. Sculpted vertical facade pilasters / sunshade fins on named multi-story buildings
  if (!hasAuthoredFacade && !spec.name.startsWith('OSM Building') && h >= 7.5) {
    const finSpacing = spec.style === 'glass_tech' ? 3.8 : spec.style === 'brutalist' ? 5.2 : 6.4;
    const finDepth = spec.style === 'brutalist' ? 0.42 : spec.style === 'glass_tech' ? 0.24 : 0.28;
    const finWidth = spec.style === 'brutalist' ? 0.55 : 0.34;
    const pilasterGeo = createPerimeterPilastersGeometry(
      relPts,
      Math.max(0.4, plinthTopLocalY),
      h - 0.15,
      finSpacing,
      finWidth,
      finDepth
    );
    if (pilasterGeo) {
      group.add(new THREE.Mesh(pilasterGeo, accentMat));
    }
  }

  // 4. Roof cornice / accent parapet fascia
  if (h > 0.8 && spec.id !== 'warren_hall' && spec.id !== 'osm_charles_lee_powell_structural_system_31810880') {
    const parapetGeo = createPerimeterBandsGeometry(
      relPts,
      [{ yBottom: h - 0.15, yTop: h + (hasAuthoredFacade ? 0.17 : 0.55) }],
      0.14,
      12,
      0,
      1
    );
    const parapetMesh = new THREE.Mesh(parapetGeo, accentMat);
    fitRoof(parapetGeo, false);
    group.add(parapetMesh);
  }

  // Engineering II round teal atrium skylights (visible in Warren 2025 aerial & Photo 5)
  if (spec.id === 'osm_engineering_ii_8818427' && partIndex === 0) {
    const skyMat = new THREE.MeshStandardMaterial({ color: 0x6ea09a, roughness: 0.25, metalness: 0.35 });
    for (const [sx, sz, sr] of [[-12, 8, 7.2], [5, 22, 6.6]]) {
      const dome = new THREE.Mesh(new THREE.CylinderGeometry(sr, sr, 0.75, 24), skyMat);
      dome.position.set(sx, h + 0.38, sz);
      group.add(dome);
    }
  }

  // 5. Rooftop mechanical penthouse & satellite-informed solar panels (if centroid lies inside polygon)
  if (!spec.omitGenericRoofEquipment && spec.width >= 18 && spec.depth >= 18 &&
      h >= 8 && pointInPolygon2D(0, 0, relPts)) {
    const pentW = THREE.MathUtils.clamp(spec.width * 0.24, 4.5, 14);
    const pentD = THREE.MathUtils.clamp(spec.depth * 0.24, 4.5, 14);
    const penthouse = new THREE.Mesh(cache.unitBoxGeo, cache.concreteMat);
    penthouse.scale.set(pentW, 2.2, pentD);
    penthouse.position.set(0, h + 1.1, 0);
    group.add(penthouse);
  }
  if (partIndex === 0) {
    addRooftopSolarArray(group, spec, cache, (lx, lz) => pointInPolygon2D(lx, lz, relPts));
  }

  // 6. Entry awnings seated at portal terrain elevation and aligned with facade
  const rotY = THREE.MathUtils.degToRad(spec.rotationDeg);
  if (partIndex === 0 && h >= 2.2 && !hasAuthoredFacade) {
    for (const p of spec.doorPortals) {
      const offset = new THREE.Vector3(p.localOffset[0], 0, p.localOffset[2]).applyAxisAngle(
        UP_AXIS,
        rotY
      );
      const portalWorldX = wp.x + offset.x;
      const portalWorldZ = wp.z + offset.z;
      const portalGroundY =
        spec.landmarkKind === 'scripps_pier'
          ? PIER_DECK_Y
          : sampleElevation(portalWorldX, portalWorldZ);
      const canopyY = THREE.MathUtils.clamp(
        portalGroundY - baseY + p.localOffset[1] + 3.4,
        2.4,
        h - 0.25
      );
      const worldYaw = rotY + p.facingYawRad;
      const canopy = new THREE.Mesh(cache.unitBoxGeo, accentMat);
      canopy.scale.set(5.6, 0.34, 2.8);
      canopy.position.set(
        offset.x - Math.sin(worldYaw) * 0.75,
        canopyY,
        offset.z - Math.cos(worldYaw) * 0.75
      );
      canopy.rotation.y = worldYaw;
      group.add(canopy);
    }
  }

  group.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });

  const colliders = buildPolygonColliders(spec, wp, baseY, relPts, plinthBottomLocalY, relHole);
  if (partIndex > 0) {
    for (const collider of colliders) collider.id += `_part_${partIndex}`;
  }
  return { group, colliders };
}

/**
 * Builds a detailed multi-part campus building for any non-landmark box-modeled BuildingSpec.
 */
function buildStandardBuilding(
  spec: BuildingSpec,
  baseY: number,
  textures: UcsdTextureSet,
  cache: BuildingMaterialCache
): { group: THREE.Group; colliders: ColliderBox[] } {
  const group = new THREE.Group();
  group.name = `building_${spec.id}`;
  const wp = geoToWorld(spec.coord, baseY);
  const rotY = THREE.MathUtils.degToRad(spec.rotationDeg);
  group.position.set(wp.x, baseY, wp.z);
  group.rotation.y = rotY;

  const colliders: ColliderBox[] = [];
  const w = spec.width;
  const d = spec.depth;
  const h = spec.height;

  const wallMat = getSharedWallMaterial(
    spec.style,
    spec.district,
    spec.primaryColor,
    spec.stories,
    w,
    h,
    textures,
    cache,
    false
  );
  const accentMat = getSharedAccentMaterial(spec.accentColor, cache);
  const winMat = getSharedWindowMaterial(
    spec.style,
    spec.stories,
    w,
    textures,
    cache,
    spec.glassColor,
    false
  );

  // Terrain-aware foundation plinth so steep hillside slopes never expose floating corners
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const cornerWorldPts = [
    [-w * 0.5, -d * 0.5],
    [w * 0.5, -d * 0.5],
    [-w * 0.5, d * 0.5],
    [w * 0.5, d * 0.5],
  ].map(([lx, lz]) => ({
    x: wp.x + lx * cos + lz * sin,
    z: wp.z - lx * sin + lz * cos,
  }));
  const minCornerY = computeMinCornerElevation(cornerWorldPts, baseY);
  const plinthBottomLocalY = Math.min(-3.15, minCornerY - baseY - 1.5);
  const plinthTopLocalY = 0.25;
  const plinthH = plinthTopLocalY - plinthBottomLocalY;

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, plinthH, d + 1.2), cache.concreteMat);
  plinth.position.set(0, plinthBottomLocalY + plinthH * 0.5, 0);
  group.add(plinth);

  const isTower = spec.stories >= 6 || spec.style === 'residential_tower';
  const podiumH = isTower ? Math.min(5.2, h * 0.22) : Math.min(4.2, h * 0.34);
  const mainH = h - podiumH;

  // Ground-level podium with recessed lobby glass
  const podium = new THREE.Mesh(new THREE.BoxGeometry(w, podiumH, d), wallMat);
  podium.position.set(0, podiumH * 0.5, 0);
  group.add(podium);

  const lobbyBand = new THREE.Mesh(new THREE.BoxGeometry(w - 3, podiumH * 0.68, d + 0.3), winMat);
  lobbyBand.position.set(0, podiumH * 0.45, 0);
  group.add(lobbyBand);

  // Main upper architectural volume (stepped slightly inward for silhouette richness)
  const inset = isTower ? 2.4 : 1.2;
  const mainBody = new THREE.Mesh(
    new THREE.BoxGeometry(w - inset, mainH, d - inset),
    spec.style === 'glass_tech' ? winMat : wallMat
  );
  mainBody.position.set(0, podiumH + mainH * 0.5, 0);
  group.add(mainBody);

  // Continuous or punched window bands along upper stories
  if (spec.style !== 'glass_tech') {
    const winW = w - inset + 0.32;
    const winD = d - inset + 0.32;
    const storyH = mainH / Math.max(1, spec.stories - 1);
    const bandCount = Math.min(spec.stories - 1, 10);
    for (let i = 0; i < bandCount; i++) {
      const by = podiumH + (i + 0.55) * (mainH / bandCount);
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(winW, Math.max(1.2, storyH * 0.52), winD),
        winMat
      );
      band.position.set(0, by, 0);
      group.add(band);
    }
  } else {
    // Glass tech buildings get horizontal aluminum sunshade louvers & concrete corner piers
    const louverCount = Math.min(spec.stories, 8);
    for (let i = 1; i <= louverCount; i++) {
      const ly = podiumH + (i / louverCount) * mainH;
      const louver = new THREE.Mesh(
        new THREE.BoxGeometry(w - inset + 0.9, 0.25, d - inset + 0.9),
        accentMat
      );
      louver.position.set(0, ly, 0);
      group.add(louver);
    }
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(2.2, h, 2.2), cache.concreteMat);
        pier.position.set(sx * ((w - inset) * 0.5 - 0.8), h * 0.5, sz * ((d - inset) * 0.5 - 0.8));
        group.add(pier);
      }
    }
  }

  // Brutalist / residential vertical architectural concrete fins
  if (spec.style === 'brutalist' || spec.style === 'residential_tower' || spec.style === 'midcentury_modern') {
    const finCount = Math.max(3, Math.floor(w / 9));
    const finGeo = new THREE.BoxGeometry(0.65, mainH + 0.4, d - inset + 1.1);
    for (let i = 0; i < finCount; i++) {
      const fx = -((w - inset) * 0.45) + (i / Math.max(1, finCount - 1)) * ((w - inset) * 0.9);
      const fin = new THREE.Mesh(finGeo, cache.concreteMat);
      fin.position.set(fx, podiumH + mainH * 0.5, 0);
      group.add(fin);
    }
  }

  // Accent parapet fascia & entry portal canopy
  const fascia = new THREE.Mesh(
    new THREE.BoxGeometry(w - inset + 0.8, 0.85, d - inset + 0.8),
    accentMat
  );
  fascia.position.set(0, h + 0.3, 0);
  group.add(fascia);

  // Rooftop mechanical penthouse & satellite-informed solar arrays
  const pentW = Math.max(6, w * 0.34);
  const pentD = Math.max(6, d * 0.34);
  const penthouse = new THREE.Mesh(cache.unitBoxGeo, cache.concreteMat);
  penthouse.scale.set(pentW, 2.6, pentD);
  penthouse.position.set(w * 0.08, h + 1.3, -d * 0.06);
  group.add(penthouse);
  addRooftopSolarArray(group, spec, cache);

  // Entry awnings at doorPortals seated at portal terrain height
  for (const p of spec.doorPortals) {
    const [lx, ly, lz] = p.localOffset;
    const portalWorldX = wp.x + lx * cos + lz * sin;
    const portalWorldZ = wp.z - lx * sin + lz * cos;
    const portalGroundY =
      spec.landmarkKind === 'scripps_pier'
        ? PIER_DECK_Y
        : sampleElevation(portalWorldX, portalWorldZ);
    const canopyY = THREE.MathUtils.clamp(portalGroundY - baseY + ly + 3.4, 2.4, h - 0.25);

    const canopy = new THREE.Mesh(cache.unitBoxGeo, accentMat);
    canopy.scale.set(6.5, 0.38, 3.2);
    canopy.position.set(
      lx - Math.sin(p.facingYawRad) * 0.75,
      canopyY,
      lz - Math.cos(p.facingYawRad) * 0.75
    );
    canopy.rotation.y = p.facingYawRad;
    group.add(canopy);
  }

  group.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });

  // Solid building collider extending down to match full downhill foundation plinth
  const boxBottomWorld = baseY + plinthBottomLocalY;
  const boxTopWorld = baseY + h;
  colliders.push({
    id: `${spec.id}_collider`,
    cx: wp.x,
    cy: (boxBottomWorld + boxTopWorld) * 0.5,
    cz: wp.z,
    halfW: w * 0.5,
    halfH: (boxTopWorld - boxBottomWorld) * 0.5,
    halfD: d * 0.5,
    rotY,
    walkableTop: false,
    tag: spec.id,
  });

  return { group, colliders };
}

/** World position and direction of every entrance. `doorMats.ts` draws them. */
/** Where the doors are. Known as soon as the ground is, before the buildings stand. */
export function placeDoorPortals(buildings: BuildingSpec[]): DoorPortalWorld[] {
  return buildings.flatMap((building) => {
    const center = geoToWorld(building.coord, 0), rotY = THREE.MathUtils.degToRad(building.rotationDeg);
    return building.doorPortals.map((plan) => {
      const site = siteBehind(plan.id), spec: DoorPortalSpec = site ? { ...plan, interiorSceneId: site.id, status: 'ready' } : plan;
      const offset = new THREE.Vector3(...spec.localOffset).applyAxisAngle(UP_AXIS, rotY);
      const x = center.x + offset.x, z = center.z + offset.z;
      const ground = building.landmarkKind === 'scripps_pier' ? PIER_DECK_Y : sampleElevation(x, z);
      const onRoof = spec.id === 'jacobs_hall_roof_lift' || spec.id === 'jacobs_hall_fallen_star';
      const y = (onRoof ? ROOF_Y : spec.id === 'geisel_east_entrance' ? Math.max(ground, GEISEL_EAST_BRIDGE_Y) : ground) + spec.localOffset[1];
      return { spec, buildingName: building.name, worldPos: { x, y, z }, worldYawRad: rotY + spec.facingYawRad };
    });
  });
}

/** Tuned surface offsets above the sampled DEM; Library Walk sits slightly proud to clear terrain bumps. */
function pathSurfaceYOffset(path: PathSpec): number {
  if (path.id === 'library_walk') return 0.1;
  if (path.surface === 'ridge_paver') return 0.115;
  if (path.surface === 'red_paver') return 0.098;
  return 0.085;
}

/** Lines fitted to authored walls, decks or stone fields; they keep their own ribbon builder. */
function hasOwnRibbon(path: PathSpec): boolean {
  return Boolean(path.isElevatedTrack) || isStoneWalk(path) || path.surface === 'boardwalk' ||
    /^geisel_(garden_walk|stair_approach|west_berm)_/.test(path.id);
}

/** Ground walks lie this far over the ground, but slip under any carriageway they meet, so the road runs through. */
function walkSurface(clearance: number) {
  const roads = roadNetwork();
  return (x: number, z: number) => {
    const onRoad = roads ? 1 - THREE.MathUtils.smoothstep(roads.edgeAt(x, z), -0.15, 0.2) : 0;
    return sampleElevation(x, z) + THREE.MathUtils.lerp(clearance, -0.06, onRoad);
  };
}

/** For a walk that crosses on a road bridge: the deck where it runs beside the road there, else its usual surface. */
function bridgeWalkSurface(points: ReadonlyArray<{ x: number; z: number }>, usual?: (x: number, z: number) => number) {
  const roads = roadNetwork();
  if (!roads || !usual) return undefined;
  const heading = (i: number) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
    const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return [(b.x - a.x) / length, (b.z - a.z) / length] as const;
  };
  const along = points.flatMap((p, i) => {
    const [tx, tz] = heading(i);
    return roads.deckAt(p.x, p.z, tx, tz) === null ? [] : [{ x: p.x, z: p.z, tx, tz }];
  });
  if (!along.length) return undefined;
  return (x: number, z: number) => {
    let near = along[0], best = Infinity;
    for (const p of along) {
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < best) { best = d; near = p; }
    }
    const deck = best < 16 ? roads.deckAt(x, z, near.tx, near.tz) : null;
    // Slips under the carriageway like any other walk.
    return deck === null ? usual(x, z) : deck + (roads.near(x, z, 14).some((h) => h.station.bridge && h.distance < h.road.half - 0.1) ? -0.05 : 0.1);
  };
}

/** Subdivides a polyline path into densely sampled 3D points along terrain or elevated viaduct */
function resamplePathPoints(path: PathSpec, terrainDetail: boolean): THREE.Vector3[] {
  const raw = path.points.map((pt) => geoToWorld(pt, 0));
  const out: THREE.Vector3[] = [];
  const stepMeters = terrainDetail ? 0.75 : 2;
  const surfaceOffset = pathSurfaceYOffset(path);
  const roads = terrainDetail ? null : roadNetwork();

  for (let i = 0; i < raw.length - 1; i++) {
    const a = raw[i];
    const b = raw[i + 1];
    const dist = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(1, Math.ceil(dist / stepMeters));
    // Quarter steps where the walk meets a kerb, so it ends cleanly there.
    const parts = roads ? 4 : 1;

    for (let s = 0; s < steps * parts; s++) {
      const t = s / (steps * parts);
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      if (s % parts && Math.abs(roads!.edgeAt(x, z)) > path.widthMeters / 2 + 1.2) continue;
      const groundY = sampleElevation(x, z);
      const y = groundY + surfaceOffset;
      out.push(new THREE.Vector3(x, y, z));
    }
  }

  const last = raw[raw.length - 1];
  const lastGroundY = sampleElevation(last.x, last.z);
  out.push(
    new THREE.Vector3(
      last.x,
      lastGroundY + surfaceOffset,
      last.z
    )
  );
  return out;
}

// The upper Snake Path is inlaid into the east terrace crossing, so match
// its surface to the bridge rather than the ground beneath the deck.
function snakePathSurface(x: number, z: number) {
  const ground = sampleElevation(x, z);
  const { minX, maxX, minZ, maxZ } = GEISEL_EAST_BRIDGE;
  const onBridge = x >= minX && x <= maxX && z >= minZ && z <= maxZ;
  return (onBridge ? Math.max(ground, GEISEL_EAST_BRIDGE_Y) : ground) + 0.105;
}

/** Builds a path surface and, for the elevated guideway, its fascia and soffit. */
function createPathRibbonGeometry(
  pts: THREE.Vector3[],
  width: number,
  tileMeters = 8,
  thickness = 0,
  edgeGroundClearance?: number,
  crossSegments = 1,
  surfaceHeight?: (x: number, z: number) => number,
  widthByRow?: Map<number, number>,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  let accumDist = 0;

  for (let i = 0; i < pts.length; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    let tx = next.x - prev.x;
    let tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    tx /= len;
    tz /= len;

    // Perpendicular right vector in XZ plane
    const rx = -tz;
    const rz = tx;

    if (i > 0) {
      accumDist += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    }

    const p = pts[i];
    const rowHalfWidth = (widthByRow?.get(i) ?? width) / 2;
    // Optional: follow the local DEM at both edges so cross slopes never punch through the paving.
    const lx = p.x - rx * rowHalfWidth;
    const lz = p.z - rz * rowHalfWidth;
    const rxp = p.x + rx * rowHalfWidth;
    const rzp = p.z + rz * rowHalfWidth;
    const leftY = edgeGroundClearance === undefined
      ? p.y
      : Math.max(p.y - 0.12, sampleElevation(lx, lz) + edgeGroundClearance);
    const rightY = edgeGroundClearance === undefined
      ? p.y
      : Math.max(p.y - 0.12, sampleElevation(rxp, rzp) + edgeGroundClearance);
    const vCoord = accumDist / tileMeters;
    const rowSize = crossSegments + 1;
    for (let j = 0; j <= crossSegments; j++) {
      const u = j / crossSegments;
      const x = THREE.MathUtils.lerp(lx, rxp, u);
      const z = THREE.MathUtils.lerp(lz, rzp, u);
      const edgeY = THREE.MathUtils.lerp(leftY, rightY, u);
      const y = surfaceHeight ? surfaceHeight(x, z) : j === 0 || j === crossSegments
        ? edgeY
        : sampleElevation(x, z) + (edgeGroundClearance ?? 0);
      positions.push(x, y, z);
      uvs.push(u, vCoord);
      if (i < pts.length - 1 && j < crossSegments) {
        const base = i * rowSize + j;
        indices.push(base, base + 1, base + rowSize);
        indices.push(base + 1, base + rowSize + 1, base + rowSize);
      }
    }
  }

  if (thickness > 0) {
    // Separate face vertices keep the concrete edges crisp when normals are computed.
    const faces = [
      [[0, -thickness], [0, 0]],          // Left fascia
      [[1, 0], [1, -thickness]],          // Right fascia
      [[1, -thickness], [0, -thickness]], // Soffit
    ];
    for (const face of faces) {
      const start = positions.length / 3;
      for (let i = 0; i < pts.length; i++) {
        for (const [edge, drop] of face) {
          const source = (i * 2 + edge) * 3;
          positions.push(positions[source], positions[source + 1] + drop, positions[source + 2]);
        }
        uvs.push(0, uvs[i * 4 + 1], 1, uvs[i * 4 + 1]);
        if (i < pts.length - 1) {
          const base = start + i * 2;
          indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
        }
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function extendSnakePathHead(pts: THREE.Vector3[], bodyWidth: number) {
  const neck = pts[pts.length - 1];
  const before = pts[pts.length - 2];
  const dx = neck.x - before.x;
  const dz = neck.z - before.z;
  const length = Math.hypot(dx, dz);
  const forward = new THREE.Vector2(dx / length, dz / length);
  const widths = new Map<number, number>();
  for (const [distance, scale] of [[0.44, 1.13], [0.88, 1.25], [1.32, 1.24],
    [1.76, 1.18], [2.2, 1.01], [2.64, 0.81], [3.06, 0.56], [3.28, 0.30], [3.4, 0.08]]) {
    const x = neck.x + distance * forward.x;
    const z = neck.z + distance * forward.y;
    widths.set(pts.length, bodyWidth * scale);
    pts.push(new THREE.Vector3(x, snakePathSurface(x, z), z));
  }
  return { widths, neck, forward };
}

function getSharedPathMaterial(
  surface: PathSurface,
  textures: UcsdTextureSet,
  cache: Map<PathSurface, THREE.MeshStandardMaterial>
): THREE.MeshStandardMaterial {
  const existing = cache.get(surface);
  if (existing) return existing;

  let mat: THREE.MeshStandardMaterial;
  switch (surface) {
    case 'asphalt':
    case 'asphalt_walk':
      mat = makeSurfaceProcedural(new THREE.MeshStandardMaterial({ roughness: 0.92 }), 'asphalt', SURFACE_TEXTURE_MEAN.asphaltWalk);
      break;
    case 'red_paver':
      mat = new THREE.MeshStandardMaterial({
        map: getRepeatedTex(textures.libraryWalkPavers, 2, 1),
        roughness: 0.85,
      });
      break;
    case 'cobble':
      mat = new THREE.MeshStandardMaterial({
        map: getRepeatedTex(textures.snakeMosaic, 1, 1), color: 0xbbb4a8, roughness: 0.94,
      });
      break;
    case 'earth':
    case 'gravel':
      mat = makeSurfaceProcedural(new THREE.MeshStandardMaterial({
        color: surface === 'earth' ? 0xa3906d : 0xc1bdb3, roughness: 0.98,
      }), 'earth', SURFACE_TEXTURE_MEAN.coastalSandstone);
      break;
    case 'ridge_paver':
      // Ridge Walk is plain pale concrete in the aerials and photographs (areas/ridge_walk/refs/SOURCES.md).
      mat = makeSurfaceProcedural(new THREE.MeshStandardMaterial({
        color: 0xcbc5b8, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      }), 'hard');
      break;
    case 'snake_slate':
      mat = new THREE.MeshStandardMaterial({
        map: getRepeatedTex(textures.snakeMosaic, 1, 1),
        roughness: 0.72,
      });
      break;
    case 'boardwalk':
      mat = new THREE.MeshStandardMaterial({
        map: getRepeatedTex(textures.pierConcreteTimber, 1, 1),
        roughness: 0.84,
      });
      break;
    case 'trolley_track':
      mat = new THREE.MeshStandardMaterial({
        map: getRepeatedTex(textures.boardFormedConcrete, 2, 1),
        color: 0xbcb7ad,
        roughness: 0.88,
      });
      break;
    case 'concrete':
    default:
      mat = makeSurfaceProcedural(new THREE.MeshStandardMaterial({
        roughness: 0.86,
      }), 'hard', SURFACE_TEXTURE_MEAN.sidewalkConcrete);
      break;
  }

  cache.set(surface, mat);
  return mat;
}

/** One Library Walk texture tile covers a light and a dark 6 ft paver band. */
const LIBRARY_WALK_TILE_METERS = 3.66;

/** Running-bond pavers in equal light warm-grey and dark blue-grey bands across the walk. */
function makeLibraryWalkPaverField(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const SIZE = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Deterministic per-paver tone variation (mulberry32).
  let seed = 0x9e3779b9;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  ctx.fillStyle = '#7d7a74';
  ctx.fillRect(0, 0, SIZE, SIZE);
  const rows = 24;
  const cols = 16;
  const paverW = SIZE / cols;
  const paverH = SIZE / rows;
  for (let row = 0; row < rows; row++) {
    const [r, g, b] = row < rows / 2 ? [178, 172, 161] : [131, 133, 136];
    for (let col = 0; col < cols; col++) {
      const tone = 0.92 + rand() * 0.14;
      ctx.fillStyle = `rgb(${Math.round(r * tone)}, ${Math.round(g * tone)}, ${Math.round(b * tone)})`;
      const x = (col + (row % 2) * 0.5) * paverW;
      for (const shift of [0, -SIZE]) ctx.fillRect(x + shift + 1.2, row * paverH + 1.2, paverW - 2.4, paverH - 2.4);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 16;
  return texture;
}

/**
 * Builds flush concrete crossing aprons where a side walk or road meets Library Walk, so the
 * junctions read as the smooth light bands seen in survey photos 1, 3 and 4 instead of the side
 * path ribbon dying underneath the paver field.
 */
function buildLibraryWalkCrossingAprons(
  paths: PathSpec[],
  walk: PathSpec,
  _textures: UcsdTextureSet
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'library_walk_crossings';
  const walkPts = walk.points.map((p) => geoToWorld(p, 0));
  const mat = makeSurfaceProcedural(new THREE.MeshStandardMaterial({
    color: 0xd2cec5,
    roughness: 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  }), 'hard', SURFACE_TEXTURE_MEAN.sidewalkConcrete);
  const halfSpan = walk.widthMeters * 0.5 + 1.2;

  const intersect2D = (
    ax: number, az: number, bx: number, bz: number,
    cx: number, cz: number, dx: number, dz: number
  ): { x: number; z: number } | null => {
    const rX = bx - ax;
    const rZ = bz - az;
    const sX = dx - cx;
    const sZ = dz - cz;
    const denom = rX * sZ - rZ * sX;
    if (Math.abs(denom) < 1e-6) return null;
    const t = ((cx - ax) * sZ - (cz - az) * sX) / denom;
    const u = ((cx - ax) * rZ - (cz - az) * rX) / denom;
    if (t < 0 || t > 1 || u < 0 || u > 1) return null;
    return { x: ax + rX * t, z: az + rZ * t };
  };

  for (const path of paths) {
    if (path.id === walk.id || path.isElevatedTrack) continue;
    if (path.surface === 'trolley_track' || path.surface === 'boardwalk') continue;
    const pts = path.points.map((p) => geoToWorld(p, 0));
    let built = false;
    for (let i = 0; i < pts.length - 1 && !built; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      let dirX = b.x - a.x;
      let dirZ = b.z - a.z;
      const dirLen = Math.hypot(dirX, dirZ) || 1;
      dirX /= dirLen;
      dirZ /= dirLen;

      for (let j = 0; j < walkPts.length - 1; j++) {
        const hit = intersect2D(a.x, a.z, b.x, b.z, walkPts[j].x, walkPts[j].z, walkPts[j + 1].x, walkPts[j + 1].z);
        if (!hit) continue;

        // T-junctions (path terminates on the walk) only flare toward the side path.
        const atStart = Math.hypot(hit.x - pts[0].x, hit.z - pts[0].z) < 1.6;
        const atEnd = Math.hypot(hit.x - pts[pts.length - 1].x, hit.z - pts[pts.length - 1].z) < 1.6;
        let from = -halfSpan;
        let to = halfSpan;
        if (atStart && !atEnd) { from = -halfSpan; to = 1.2; }
        else if (atEnd && !atStart) { from = -1.2; to = halfSpan; }

        const apronWidth = THREE.MathUtils.clamp(path.widthMeters * 1.15, 3.6, 7.4);
        const samples = 6;
        const centre: THREE.Vector3[] = [];
        for (let k = 0; k < samples; k++) {
          const dist = from + ((to - from) * k) / (samples - 1);
          const x = hit.x + dirX * dist;
          const z = hit.z + dirZ * dist;
          centre.push(new THREE.Vector3(x, sampleElevation(x, z) + 0.118, z));
        }
        const geo = createPathRibbonGeometry(centre, apronWidth, 4.8);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.name = `library_walk_crossing_${path.id}`;
        mesh.receiveShadow = true;
        group.add(mesh);
        built = true;
        break;
      }
    }
  }

  return group;
}

function buildPedestrianCrossing(path: PathSpec, points: THREE.Vector3[],
  surfaces: { asphalt: THREE.Material; concrete: THREE.Material }, paint: THREE.Material): THREE.Group {
  const root = new THREE.Group();
  root.name = `path_${path.id}`;
  // On a campus road the carriageway itself is the crossing and only the ramps at its ends are drawn.
  const roads = roadNetwork();
  const onRoad = points.some((p) => (roads?.edgeAt(p.x, p.z) ?? 9) < -0.5);
  const crossing = new THREE.Mesh(
    createPathRibbonGeometry(points, path.widthMeters, 3.6, 0, 0.06, 3, walkSurface(onRoad ? 0.06 : 0.05)),
    onRoad ? surfaces.concrete : surfaces.asphalt);
  crossing.receiveShadow = true;
  root.add(crossing);
  const height = (x: number, z: number) => sampleElevation(x, z) +
    THREE.MathUtils.lerp(0.05, 0.075, THREE.MathUtils.smoothstep(roads?.edgeAt(x, z) ?? 9, -0.2, 0.3));
  if (path.crossing !== 'marked') return root;

  const route = new THREE.CurvePath<THREE.Vector3>();
  for (let i = 1; i < points.length; i++) {
    route.add(new THREE.LineCurve3(points[i - 1], points[i]));
  }
  const length = route.getLength();
  const verts: number[] = [];
  const indices: number[] = [];
  const count = Math.max(1, Math.round((length - 0.6) / 0.86));
  const interval = (length - 0.5) / count;
  for (let i = 0; i < count; i++) {
    const center = 0.25 + (i + 0.5) * interval;
    const stripeHalf = Math.min(0.22, interval * 0.26);
    const first = verts.length / 3;
    // Tessellate painted stripes across the grade so they sit flush on the road.
    for (const distance of [center - stripeHalf, center + stripeHalf]) {
      const t = THREE.MathUtils.clamp(distance / length, 0, 1);
      const p = route.getPointAt(t);
      const tangent = route.getTangentAt(t);
      for (let column = 0; column <= 6; column++) {
        const offset = (column / 6 - 0.5) * (path.widthMeters - 0.22);
        const x = p.x - tangent.z * offset;
        const z = p.z + tangent.x * offset;
        verts.push(x, height(x, z), z);
      }
    }
    for (let column = 0; column < 6; column++) {
      const i = first + column;
      indices.push(i, i + 1, i + 7, i + 1, i + 8, i + 7);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const stripes = new THREE.Mesh(geometry, paint);
  stripes.name = 'reflective_road_paint';
  stripes.receiveShadow = true;
  root.add(stripes);
  return root;
}

/**
 * Builds all UCSD roads, Library Walk / Ridge Walk pavers, Snake Path mosaic, and Blue Line Trolley Viaduct.
 */
function buildMappedStairs(path: PathSpec, material: THREE.Material, colliders: ColliderBox[]): THREE.Group {
  const group = new THREE.Group();
  group.name = `path_${path.id}`;
  const route = path.points.map((point) => geoToWorld(point));
  const lengths = route.slice(1).map((end, i) => Math.hypot(end.x - route[i].x, end.z - route[i].z));
  const total = lengths.reduce((sum, length) => sum + length, 0);
  const steps: ColliderBox[] = [];
  for (const [index, length] of lengths.entries()) {
    if (length < 0.08) continue;
    const start = route[index];
    const end = route[index + 1];
    const low = sampleElevation(start.x, start.z);
    const high = sampleElevation(end.x, end.z);
    const count = Math.min(160, Math.max(1, Math.ceil(Math.abs(high - low) / 0.17),
      Math.round(path.stepCount ? path.stepCount * length / total : length / 0.33)));
    const tread = length / count;
    const rotY = Math.atan2(end.x - start.x, end.z - start.z);
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const cx = THREE.MathUtils.lerp(start.x, end.x, t);
      const cz = THREE.MathUtils.lerp(start.z, end.z, t);
      const top = Math.max(THREE.MathUtils.lerp(low, high, t), sampleElevation(cx, cz)) + 0.09;
      const halfH = 0.20;
      steps.push({ id: `${path.id}_${index}_${i}`, cx, cy: top - halfH, cz,
        halfW: path.widthMeters / 2, halfH, halfD: tread / 2, rotY, walkableTop: true });
    }
  }
  if (!steps.length) return group;
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), material, steps.length);
  const transform = new THREE.Object3D();
  for (const [i, step] of steps.entries()) {
    transform.position.set(step.cx, step.cy, step.cz);
    transform.rotation.y = step.rotY;
    transform.scale.set(2 * step.halfW, 2 * step.halfH, 2 * step.halfD + 0.002);
    transform.updateMatrix();
    mesh.setMatrixAt(i, transform.matrix);
  }
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  group.add(mesh);
  colliders.push(...steps);
  return group;
}

export function buildCampusPaths(
  paths: PathSpec[],
  textures: UcsdTextureSet,
  libraryWalk?: LibraryWalkDetail,
): { group: THREE.Group; colliders: ColliderBox[] } {
  const group = new THREE.Group();
  group.name = 'ucsd_paths_and_roads';
  const colliders: ColliderBox[] = [];
  const pathMatCache = new Map<PathSurface, THREE.MeshStandardMaterial>();
  const libraryWalkTexture = libraryWalk
    ? makeLibraryWalkConcrete(libraryWalk)
    : getRepeatedTex(textures.libraryWalkConcrete, 2, 1);
  if (libraryWalk) libraryWalkTexture.repeat.set(2, 1);
  const libraryWalkPaverField = makeLibraryWalkPaverField();
  const libraryWalkPath = paths.find((candidate) => candidate.id === 'library_walk');
  const libraryWalkWidth = libraryWalkPath?.widthMeters ?? 9.144;
  if (libraryWalkPaverField) {
    // One tile holds two paver bands (v is already in tile units); repeat across the 30 ft width.
    libraryWalkPaverField.repeat.set(libraryWalkWidth / LIBRARY_WALK_TILE_METERS, 1);
  }
  const libraryWalkMat = new THREE.MeshStandardMaterial({
    map: libraryWalkPaverField ?? libraryWalkTexture,
    color: 0xffffff,
    roughness: 0.86,
  });

  const crossingPaint = new THREE.MeshStandardMaterial({ color: 0xe8e5d8, roughness: 0.83,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const northernLandscape = buildNorthCampusLandscape(textures);
  group.add(tagSource(northernLandscape.group, 'module:northCampusLandscape'));
  colliders.push(...tagColliders(northernLandscape.colliders, 'module:northCampusLandscape'));
  let libraryWalkFurnished = false;
  // Provenance: everything a path adds (ribbon, crossing, stairs, Library Walk furniture) is tagged with its id.
  const osmPathIds = new Set(OSM_PATHS.map(({ id }) => id));
  const pathSource = (id: string) => `${osmPathIds.has(id) ? 'osmPaths' : 'campusData.PATHS'}#${id}`;
  const pathSpan = provenanceSpan(group, colliders);

  const walks = walkNetwork(paths);
  const roads = buildRoadSurfaces(paths);
  if (roads.fills) group.add(roads.fills);
  for (let i = 0; i < paths.length; i++) {
    const path = paths[i];
    pathSpan.tag(i > 0 ? pathSource(paths[i - 1].id) : undefined);
    if (path.road) {
      const road = roads.meshes.get(path.id);
      if (road) group.add(road);
      colliders.push(...roads.colliders.get(path.id) ?? []);
      continue;
    }
    if (path.onPaving) continue;
    if (path.isElevatedTrack) {
      const guideway = buildGuideway();
      group.add(guideway.group);
      colliders.push(...guideway.colliders);
      continue;
    }
    if (path.stairs) {
      group.add(buildMappedStairs(path, getSharedPathMaterial(path.surface, textures, pathMatCache), colliders));
      continue;
    }
    const westBerm = path.id === 'geisel_west_berm_walk';
    const northCorridor = path.points.some((p) => {
      const { x, z } = geoToWorld(p);
      return isNorthCampusCorridor(x, z);
    });
    const terrainDetail = path.id === 'library_walk' || path.surface === 'snake_slate' || path.id.startsWith('geisel_garden_walk_') ||
      path.id.startsWith('geisel_stair_approach_') || westBerm || northCorridor;
    if (!path.crossing && !hasOwnRibbon(path)) {
      // Walks follow the ground across their full width: a flat cross-section floats on the downhill edge
      // and buries the uphill one. The north corridor lies higher, level with its authored paving.
      const usual = walkSurface(!northCorridor ? 0.06 : path.widthMeters >= 4 ? 0.165 : path.widthMeters >= 2.2 ? 0.135 : 0.105);
      const walk = walks.walks.get(path.id)!;
      const rows = walks.rows(walk, roadNetwork(), northCorridor ? 1.2 : 2);
      let geometry = walks.build(walk, rows, bridgeWalkSurface(rows, usual) ?? usual, 7);
      // Marshall flights carry their own decks and treads; a walk ribbon traced along one stops at its cheeks.
      if (geometry && northCorridor) geometry = clipOutsideMarshallFlights(geometry);
      if (!geometry) continue; // Wholly under another walk: a duplicate.
      const mesh = new THREE.Mesh(geometry, getSharedPathMaterial(path.surface, textures, pathMatCache));
      mesh.name = `path_${path.id}`;
      mesh.receiveShadow = true;
      group.add(mesh);
      continue;
    }
    const pts = resamplePathPoints(path, terrainDetail);
    if (path.crossing) {
      group.add(buildPedestrianCrossing(path, pts, { asphalt: getSharedPathMaterial('asphalt_walk', textures, pathMatCache),
        concrete: getSharedPathMaterial('concrete', textures, pathMatCache) }, crossingPaint));
      continue;
    }
    const snakeHead = path.id === 'snake_path' ? extendSnakePathHead(pts, path.widthMeters) : undefined;
    const tileLen = path.id === 'library_walk'
      ? LIBRARY_WALK_TILE_METERS
      : path.surface === 'snake_slate' ? 4 : 7;
    // Ground paths: sample the LiDAR at both ribbon edges so the surface follows the cross-slope.
    const edgeClearance = path.id === 'library_walk' ? 0.075 : !terrainDetail ? 0.06
      : northCorridor ? 0.165 : 0.105;
    const pathSurface = snakeHead ? snakePathSurface : westBerm ? (x: number, z: number) => {
      const { minX, maxX, minZ, maxZ, y } = GEISEL_WEST_BRIDGE;
      return x >= minX && x <= maxX && z >= minZ && z <= maxZ
        ? Math.max(sampleElevation(x, z), y) + 0.06
        : sampleElevation(x, z) + 0.105;
    } : northCorridor
      // The centreline clamp lifted the downhill edge of a wide walk on a bank up to 0.8 m off the ground.
      ? walkSurface(edgeClearance)
      // The Geisel garden walks run along the top of the court's retaining walls, so their edge must not follow the drop.
      : path.id.startsWith('geisel_stair_approach_') ? walkSurface(0.105) : undefined;
    const deckSurface = snakeHead || westBerm ? undefined : bridgeWalkSurface(pts, pathSurface);
    const ribbonGeo = createPathRibbonGeometry(
      pts,
      path.widthMeters,
      tileLen,
      0,
      edgeClearance,
      northCorridor ? Math.max(2, Math.ceil(path.widthMeters / 1.0)) : terrainDetail ? 4 : Math.max(2, Math.ceil(path.widthMeters / 1.2)),
      deckSurface ?? pathSurface,
      snakeHead?.widths,
    );
    const ribbonMat =
      path.id === 'library_walk'
        ? libraryWalkMat
        : getSharedPathMaterial(path.surface, textures, pathMatCache);

    const mesh = new THREE.Mesh(ribbonGeo, ribbonMat);
    mesh.name = `path_${path.id}`;
    mesh.receiveShadow = true;
    group.add(mesh);
    if (snakeHead) {
      const eyeGeometry = new THREE.CircleGeometry(0.22, 16);
      eyeGeometry.rotateX(-Math.PI / 2);
      const eyeMaterial = new THREE.MeshStandardMaterial({ color: 0xa2a998, roughness: 0.88 });
      const { neck, forward } = snakeHead;
      for (const side of [-1, 1]) {
        const x = neck.x + 1.85 * forward.x - side * 0.79 * forward.y;
        const z = neck.z + 1.85 * forward.y + side * 0.79 * forward.x;
        const eye = new THREE.Mesh(eyeGeometry, eyeMaterial);
        eye.name = 'snake_path_inlaid_eye';
        eye.position.set(x, snakePathSurface(x, z) + 0.025, z);
        eye.receiveShadow = true;
        group.add(eye);
      }
    }
    // Library Walk stones, curb and street furniture are built once, never per path segment.
    if (path.id === 'library_walk') {
      group.add(buildLibraryWalkCrossingAprons(paths, path, textures));
    }
    if (path.id === 'library_walk' && !libraryWalkFurnished) {
      libraryWalkFurnished = true;
      group.add(buildLibraryWalkDentils(textures, colliders, libraryWalk));
      group.add(buildLibraryWalkGrounds(colliders));
    }
  }
  if (paths.length) pathSpan.tag(pathSource(paths[paths.length - 1].id));

  return { group, colliders };
}

/**
 * Builds all UCSD campus buildings (landmark, polygon-extruded OSM, and procedural box)
 * plus door portals.
 */
export function buildCampusBuildings(
  buildings: BuildingSpec[],
  textures: UcsdTextureSet,
  draft?: BuildingDraft,
  surveyMeshes?: ReadonlyMap<string, LoadedSurveyMesh>
): BuildingsBuildResult {
  const group = new THREE.Group();
  group.name = 'ucsd_buildings_group';

  const colliders: ColliderBox[] = [];
  const emissiveMaterials: THREE.MeshStandardMaterial[] = [];
  const animatedCallbacks: Array<(t: number) => void> = [];
  const materialCache = createBuildingMaterialCache(textures, emissiveMaterials);
  const districtMaterials = new DistrictMaterials(emissiveMaterials);

  // Provenance: anything not tagged finer (survey GLB nodes, recipe parts) gets `building:<id>`.
  const buildingSpan = provenanceSpan(group, colliders);
  for (let i = 0; i < buildings.length; i++) {
    const spec = buildings[i];
    buildingSpan.tag(i > 0 ? `building:${buildings[i - 1].id}` : undefined);
    const center = geoToWorld(spec.coord, 0);
    const baseY = getBaseElevation(spec, center.x, center.z);
    const recipe = draft?.site.id === spec.id && draft.recipe ? draft.recipe : recipeForBuilding(spec);
    const surveyMesh = draft?.recipe && draft.site.id === spec.id ? undefined : surveyMeshes?.get(spec.id);
    if (surveyMesh) {
      colliders.push(...placeSurveyMesh(surveyMesh, spec, baseY, textures));
      group.add(surveyMesh.group);
      if (spec.id === 'price_center_west') {
        const courtyard = buildPriceWestCourtyard(districtMaterials);
        group.add(courtyard.group);
        colliders.push(...courtyard.colliders);
        animatedCallbacks.push(courtyard.update);
      }
      if (spec.landmarkKind === 'jacobs_fallen_star') {
        const roofAndEntrances = buildJacobsWithFallenStar(spec, baseY, textures, false);
        group.add(roofAndEntrances.group);
        emissiveMaterials.push(...roofAndEntrances.emissiveMaterials);
        colliders.push(...roofAndEntrances.colliders);
      }
      continue;
    }
    if (recipe) {
      const authored = buildRecipeParts(spec, recipe, recipe.pads?.length && spec.landmarkKind !== 'scripps_pier'
        ? sampleBaseElevation(center.x, center.z) : baseY, textures);
      group.add(authored.group);
      colliders.push(...authored.colliders);
      emissiveMaterials.push(...authored.emissiveMaterials);
      if (spec.id === 'geisel') {
        const approach = buildRecipeParts(spec, GEISEL_APPROACH_RECIPE, baseY, textures, 'buildingPipeline/geiselApproach.json');
        approach.group.name = 'geisel_library_walk_approach';
        const forum = buildGeiselForumDetails();
        const tower = buildGeiselTower(baseY);
        const entrance = buildSouthEntrance(baseY);
        group.add(approach.group, forum.group, tower.group, entrance.group, buildCourtGlass([recipe, GEISEL_APPROACH_RECIPE], baseY));
        colliders.push(...approach.colliders, ...forum.colliders, ...tower.colliders, ...entrance.colliders);
      }
      if (recipe.shell === 'recipe') continue;
    }

    // Authored district exteriors (src/world/districts) replace landmark and generic shells.
    const facade = districtFacade(spec.id);
    if (facade) {
      const context = createFacadeContext(spec, baseY, districtMaterials);
      const result = facade(context) ?? {};
      const authored = context.batch.finish();
      authored.name = `building_${spec.id}`;
      authored.position.set(center.x, baseY, center.z);
      group.add(authored);
      const walls = result.colliders ?? context.rings.flatMap((ring, part) => buildPolygonColliders(
        spec, center, baseY, ring.map(([x, z]) => ({ x, z })), Math.min(-3.5, context.lowestGround(ring) - 1.5),
      ).map((box) => part ? { ...box, id: `${box.id}_part_${part}` } : box));
      colliders.push(...walls, ...result.extraColliders ?? []);
      animatedCallbacks.push(...result.animatedCallbacks ?? []);
      continue;
    }

    if (spec.landmarkKind) {
      const lm = buildLandmarkBuilding(spec, baseY, textures);
      if (lm) {
        group.add(lm.group);
        colliders.push(...lm.colliders);
        emissiveMaterials.push(...lm.emissiveMaterials);
        animatedCallbacks.push(...lm.animatedCallbacks);
        continue;
      }
    }

    // A mapped garage podium whose roof is at grade (LiDAR 0.35 m) is the
    // Sixth quad itself. Extruding it floods streets and lawns with a deck,
    // so the DEM-following ground, paths and lawns represent its surface.
    const groundLevelPodium = spec.height <= 0.45 && (spec.footprint?.length ?? 0) >= 3 &&
      isNorthCampusCorridor(center.x, center.z);
    if (groundLevelPodium) continue;
    // The Ridge Walk Academic Complex survey mesh already covers this footprint (podium_2 and the
    // shared tower). Extruding the OSM block as well z-fights with it and walls in its lobby.
    if (spec.id === SIXTH_SOCIAL_SCIENCES_ALIAS) continue;

    if (spec.footprint && spec.footprint.length >= 3) {
      const footprints = [spec.footprint, ...(spec.additionalFootprints ?? [])];
      const isPriceWest = spec.id === 'price_center_west';
      for (const [partIndex, footprint] of footprints.entries()) {
        const northWing = isPriceWest && partIndex === 1;
        const partSpec = northWing ? { ...spec, height: 8.4, stories: 2 }
          : { ...spec, height: warrenResearchGroundHeight(spec) };
        const partBaseY = northWing ? sampleElevation(45, 126) : baseY;
        const poly = buildPolygonBuilding(
          partSpec, footprint, partIndex, partBaseY, textures, materialCache,
          false, partIndex === 0 ? recipe?.roofHeights : undefined,
        );
        if (isPriceWest && partIndex === 0) {
          const courtyard = buildPriceWestCourtyard(districtMaterials);
          courtyard.group.position.sub(poly.group.position);
          poly.group.add(courtyard.group);
          colliders.push(...courtyard.colliders);
          animatedCallbacks.push(courtyard.update);
        }
        group.add(poly.group);
        colliders.push(...poly.colliders);
      }
      for (const [index, tier] of cmrrUpperTiers(spec.id).entries()) {
        const upper = buildPolygonBuilding({ ...spec, height: tier.height, stories: 1 },
          tier.footprint, footprints.length + index, baseY + tier.base, textures, materialCache, true);
        group.add(upper.group);
        colliders.push(...upper.colliders);
      }
      if (spec.upperVolume) {
        const { footprint, height, stories } = spec.upperVolume;
        const upper = buildPolygonBuilding(
          { ...spec, height, stories }, footprint, footprints.length, baseY + spec.height, textures, materialCache, true
        );
        group.add(upper.group);
        colliders.push(...upper.colliders);
      }
      continue;
    }

    const std = buildStandardBuilding(spec, baseY, textures, materialCache);
    group.add(std.group);
    colliders.push(...std.colliders);
  }

  if (buildings.length) buildingSpan.tag(`building:${buildings[buildings.length - 1].id}`);

  return {
    group,
    colliders,
    portals: placeDoorPortals(buildings),
    emissiveMaterials,
    animatedCallbacks,
  };
}
