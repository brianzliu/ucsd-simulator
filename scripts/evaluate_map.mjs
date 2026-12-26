#!/usr/bin/env node
/**
 * Quantitative Evaluator Harness for ucsd-simulator.
 * Compiles src/world/{projection,terrain,campusData} via esbuild in-memory and evaluates:
 *   1. Geospatial accuracy vs OpenStreetMap (data/raw/osm_ucsd.json)
 *   2. Elevation RMSE vs USGS NED 10m DEM (data/raw/usgs_ned10m_dem.json) + building corner seating
 *   3. Path / Transit network coverage & CampusTrafficManager route preservation
 *   4. TypeScript typecheck & Vite production bundle status
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';

const OSM_PATH = path.resolve('data/raw/osm_ucsd.json');
const DEM_PATH = path.resolve('data/raw/usgs_ned10m_dem.json');
const PILOT_IDS = new Set(['geisel', 'price_center_west', 'price_center_east', 'sixth_catalyst']);
const PILOT_GROUND_PATH = 'map-agents/resources/pilot_ground_samples.json';
const libraryWalkSurvey = JSON.parse(fs.readFileSync('src/world/libraryWalkStones.json', 'utf8'));
const PILOT_MODELS = [
  { id: 'geisel', group: 'landmark_geisel', recipeGroup: 'building_recipe_geisel', parts: 1, height: 37.36, texture: 'geisel-concrete' },
  { id: 'price_center_west', group: 'building_price_center_west', parts: 2, height: 12.8, texture: 'price-west-stone' },
  { id: 'price_center_east', group: 'building_price_center_east', parts: 1, height: 17.07, texture: 'price-east-stucco' },
  { id: 'sixth_catalyst', group: 'building_sixth_catalyst', parts: 3, height: 39.624, texture: 'catalyst-panels' },
];

function checkApproach(start, goal, colliders, physics) {
  const position = { ...start, y: physics.sampleWalkableElevation(start.x, start.z, colliders, start.y + 0.5) };
  let grounded = true;
  let velocityY = 0;
  const maxFrames = Math.ceil(Math.hypot(goal.x - start.x, goal.z - start.z) * 30) + 60;
  for (let frame = 0; frame < maxFrames; frame++) {
    const dx = goal.x - position.x;
    const dz = goal.z - position.z;
    const remaining = Math.hypot(dx, dz);
    if (remaining < 0.25) return goal.y === undefined || Math.abs(goal.y - position.y) < 0.25;
    const speed = Math.min(3, remaining * 60);
    const velocity = { x: dx * speed / remaining, y: velocityY, z: dz * speed / remaining };
    grounded = physics.resolvePlayerPhysics(position, velocity, 1 / 60, grounded, colliders).grounded;
    velocityY = velocity.y;
  }
  return false;
}

async function loadTsModule(entryRelPath) {
  const tmpOut = path.resolve(`.tmp_eval_${path.basename(entryRelPath, '.ts')}.mjs`);
  await esbuild.build({
    entryPoints: [path.resolve(entryRelPath)],
    outfile: tmpOut,
    bundle: true,
    format: 'esm',
    platform: 'node',
    external: ['three'],
    logLevel: 'silent',
  });
  try {
    const mod = await import(`${pathToFileURL(tmpOut).href}?t=${Date.now()}`);
    return mod;
  } finally {
    if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut);
  }
}

function normName(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function haversineMetersApprox(a, b) {
  const dx = (a.lon - b.lon) * 93480;
  const dz = -(a.lat - b.lat) * 110900;
  return Math.hypot(dx, dz);
}

function centroidOfPolygon(poly) {
  let lat = 0;
  let lon = 0;
  for (const p of poly) {
    lat += p.lat;
    lon += p.lon;
  }
  return { lat: lat / poly.length, lon: lon / poly.length };
}

function pathLengthMeters(pts, geoToWorld) {
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = geoToWorld(pts[i], 0);
    const b = geoToWorld(pts[i + 1], 0);
    total += Math.hypot(b.x - a.x, b.z - a.z);
  }
  return total;
}

async function main() {
  const osm = JSON.parse(fs.readFileSync(OSM_PATH, 'utf8'));
  const dem = JSON.parse(fs.readFileSync(DEM_PATH, 'utf8'));

  const proj = await loadTsModule('src/world/projection.ts');
  const terrain = await loadTsModule('src/world/terrain.ts');
  const campus = await loadTsModule('src/world/campusData.ts');

  const { geoToWorld, ORIGIN_ASL_METERS } = proj;
  const { sampleElevation, OCEAN_Y, decodeDem1mBuffer, setHighResDem1m } = terrain;
  const { BUILDINGS, PATHS, DISTRICTS, STUART_ARTWORKS } = campus;

  let dem1mMetrics = { loaded: false, resolutionMeters: null, sampleCount: 0 };
  const dem1mPath = path.resolve('public/data/ucsd_dem_1m.bin.gz');
  if (fs.existsSync(dem1mPath)) {
    const rawBuf = zlib.gunzipSync(fs.readFileSync(dem1mPath));
    const ab = rawBuf.buffer.slice(rawBuf.byteOffset, rawBuf.byteOffset + rawBuf.byteLength);
    const grid1m = decodeDem1mBuffer(ab);
    setHighResDem1m(grid1m);
    dem1mMetrics = {
      loaded: true,
      resolutionMeters: 1.0,
      sampleCount: grid1m.cols * grid1m.rows,
      cols: grid1m.cols,
      rows: grid1m.rows,
    };
  }

  let treeInventoryMetrics = { loaded: false, totalTrees: 0, speciesCount: 0, ucsdInventoryCount: 0 };
  const treesPath = path.resolve('public/data/ucsd_trees.json');
  if (fs.existsSync(treesPath)) {
    const treeJson = JSON.parse(fs.readFileSync(treesPath, 'utf8'));
    treeInventoryMetrics = {
      loaded: true,
      totalTrees: treeJson.totalTrees ?? treeJson.trees?.length ?? 0,
      speciesCount: Array.isArray(treeJson.species) ? treeJson.species.length : 0,
      ucsdInventoryCount: treeJson.sourceCounts?.ucsdInventory ?? 0,
      osmMappedCount: treeJson.sourceCounts?.osmMapped ?? 0,
      canopyLidarCount: treeJson.sourceCounts?.canopyLidar ?? 0,
    };
  }

  const lidarMatchedBuildings = BUILDINGS.filter((b) => b.heightSource === 'ucsd_lidar').length;
  const osmTaggedHeightBuildings = BUILDINGS.filter((b) => b.heightSource === 'osm').length;
  const centralLandscape = await loadTsModule('src/world/centralLandscapeData.ts');
  const centralGroundPresent = fs.existsSync('public/textures/ucsd_geisel_ground.png');

  // 1. Elevation accuracy vs USGS NED10m DEM
  const { minX, maxX, cols, minZ, maxZ, rows } = dem.grid;
  const dx = (maxX - minX) / (cols - 1);
  const dz = (maxZ - minZ) / (rows - 1);

  let sqErrSum = 0;
  let maxAbsErr = 0;
  let maxErrPoint = null;
  let count = 0;
  let landSqErr = 0;
  let landCount = 0;

  for (let r = 0; r < rows; r++) {
    const z = minZ + r * dz;
    for (let c = 0; c < cols; c++) {
      const x = minX + c * dx;
      const asl = dem.elevationsAsl[r * cols + c];
      const expectedRel = asl - dem.geiselAslMeters;
      const actualRel = sampleElevation(x, z);
      const err = Math.abs(actualRel - expectedRel);
      sqErrSum += err * err;
      count++;
      if (asl > 0.5) {
        landSqErr += err * err;
        landCount++;
      }
      if (err > maxAbsErr) {
        maxAbsErr = err;
        maxErrPoint = { x: Math.round(x), z: Math.round(z), asl, expectedRel: +expectedRel.toFixed(2), actualRel: +actualRel.toFixed(2) };
      }
    }
  }

  const rmseAll = Math.sqrt(sqErrSum / Math.max(1, count));
  const rmseLand = Math.sqrt(landSqErr / Math.max(1, landCount));
  const geiselOriginY = sampleElevation(0, 0);

  // 2. Building geospatial accuracy & seating
  const buildingsWithFootprint = BUILDINGS.filter((b) => Array.isArray(b.footprint) && b.footprint.length >= 3).length;
  const namedInWorld = BUILDINGS.filter((b) => b.name && !b.name.startsWith('OSM Building'));

  // Check coverage of OSM named buildings (by osmId, name token match, or <= 16m centroid match)
  const osmNamed = osm.buildings.filter((b) => b.name && b.areaSqM >= 100);
  let matchedOsmNamed = 0;
  const centroidErrors = [];
  const unmatchedNotable = [];

  const tokenMatch = (a, b) => {
    const ta = normName(a).split(' ').filter((w) => w.length >= 3);
    const tb = new Set(normName(b).split(' ').filter((w) => w.length >= 3));
    if (ta.length === 0 || tb.size === 0) return false;
    let hits = 0;
    for (const w of ta) if (tb.has(w)) hits++;
    return hits >= Math.min(2, ta.length);
  };

  for (const ob of osmNamed) {
    const oc = centroidOfPolygon(ob.polygon);
    const oNorm = normName(ob.name);
    let bestDist = Infinity;
    for (const wb of BUILDINGS) {
      const d = haversineMetersApprox(oc, wb.coord);
      const wNorm = normName(wb.name);
      const sameOsm = wb.osmId && wb.osmId === ob.osmId;
      const sameName =
        oNorm.length > 3 && wNorm && (wNorm.includes(oNorm) || oNorm.includes(wNorm) || tokenMatch(oNorm, wNorm));
      if (sameOsm || (sameName && d < 120) || d < 16) {
        if (d < bestDist) bestDist = d;
      }
    }
    if (bestDist < Infinity) {
      matchedOsmNamed++;
      centroidErrors.push(bestDist);
    } else if (ob.areaSqM >= 500) {
      unmatchedNotable.push({ name: ob.name, areaSqM: ob.areaSqM, osmId: ob.osmId });
    }
  }

  // Check duplicate / physically overlapping buildings in BUILDINGS (centroid inside another building's OBB)
  const worldCentroids = BUILDINGS.map((b) => ({
    id: b.id,
    name: b.name,
    isLandmark: Boolean(b.landmarkKind),
    height: b.height,
    w: geoToWorld(b.coord, 0),
    halfW: b.width * 0.5,
    halfD: b.depth * 0.5,
    rotY: (b.rotationDeg * Math.PI) / 180,
    r: Math.max(b.width, b.depth) * 0.5,
  }));
  const overlappingPairs = [];
  for (let i = 0; i < worldCentroids.length; i++) {
    for (let j = i + 1; j < worldCentroids.length; j++) {
      const a = worldCentroids[i];
      const b = worldCentroids[j];
      if (a.height < 0.6 || b.height < 0.6) continue; // Ignore underground sub-plaza parking deck footprints
      const dist = Math.hypot(a.w.x - b.w.x, a.w.z - b.w.z);
      if (dist > a.r + b.r) continue;
      const dx = a.w.x - b.w.x;
      const dz = a.w.z - b.w.z;
      const cb = Math.cos(b.rotY);
      const sb = Math.sin(b.rotY);
      const lxa = dx * cb - dz * sb;
      const lza = dx * sb + dz * cb;
      const aInB = Math.abs(lxa) < b.halfW - 1.0 && Math.abs(lza) < b.halfD - 1.0;

      const ca = Math.cos(a.rotY);
      const sa = Math.sin(a.rotY);
      const lxb = -dx * ca + dz * sa;
      const lzb = -dx * sa - dz * ca;
      const bInA = Math.abs(lxb) < a.halfW - 1.0 && Math.abs(lzb) < a.halfD - 1.0;

      if (aInB || bInA) {
        overlappingPairs.push({ a: a.id, b: b.id, distMeters: +dist.toFixed(1) });
      }
    }
  }

  // Check building corner slope delta (floating/buried corner risk if delta > 3.4m plinth)
  const steepSlopeBuildings = [];
  for (const b of BUILDINGS) {
    if (b.landmarkKind === 'scripps_pier') continue;
    const center = geoToWorld(b.coord, 0);
    const baseY = sampleElevation(center.x, center.z);
    let maxCornerDrop = 0;
    const pts =
      Array.isArray(b.footprint) && b.footprint.length >= 3
        ? [b.footprint, ...(b.additionalFootprints ?? [])].flatMap((ring) => ring.map((g) => geoToWorld(g, 0)))
        : [
            { x: center.x - b.width * 0.5, z: center.z - b.depth * 0.5 },
            { x: center.x + b.width * 0.5, z: center.z - b.depth * 0.5 },
            { x: center.x - b.width * 0.5, z: center.z + b.depth * 0.5 },
            { x: center.x + b.width * 0.5, z: center.z + b.depth * 0.5 },
          ];
    for (const pt of pts) {
      const cy = sampleElevation(pt.x, pt.z);
      const drop = baseY - cy;
      if (drop > maxCornerDrop) maxCornerDrop = drop;
    }
    if (maxCornerDrop > 3.2) {
      steepSlopeBuildings.push({ id: b.id, name: b.name, cornerDropMeters: +maxCornerDrop.toFixed(2) });
    }
  }

  // District distribution
  const byDistrict = {};
  for (const d of DISTRICTS) byDistrict[d.id] = 0;
  for (const b of BUILDINGS) {
    byDistrict[b.district] = (byDistrict[b.district] || 0) + 1;
  }

  // 3. Paths & Traffic Routes
  const requiredRouteIds = [
    'library_walk',
    'ridge_walk',
    'warren_mall',
    'snake_path',
    'scripps_boardwalk',
    'gilman_drive',
    'voigt_drive',
    'scholars_drive_north',
    'scholars_drive_south',
    'la_jolla_shores_dr',
    'blue_line_trolley',
  ];
  const pathIds = new Set(PATHS.map((p) => p.id));
  const missingTrafficRoutes = requiredRouteIds.filter((id) => !pathIds.has(id));
  const libraryWalk = PATHS.find(({ id }) => id === 'library_walk');
  const gilman = PATHS.find(({ id }) => id === 'gilman_drive');
  const violet = STUART_ARTWORKS.find(({ id }) => id === 'violet_v');
  const centralMap = {
    surveyedTrees: centralLandscape.CENTRAL_MAPPED_TREES.length,
    centralGroundPresent,
    libraryWalkConcrete: libraryWalk?.surface === 'concrete',
    gilmanClearOfCampusInterior: Boolean(gilman && gilman.points.every(({ lat }) => lat < 32.8773)),
    violetVAtMappedGrove: Boolean(violet &&
      Math.hypot(violet.coord.lat - 32.878666, violet.coord.lon + 117.238822) < 0.00002),
  };
  let totalPathMeters = 0;
  for (const p of PATHS) {
    totalPathMeters += pathLengthMeters(p.points, geoToWorld);
  }

  // Required Mission / Fast Travel Building IDs
  const requiredBuildingIds = [
    'geisel',
    'price_center_west',
    'jacobs_hall',
    'peterson_hall',
    'sixth_tapestry',
    'erc_great_hall',
    'rimac_arena',
    'scripps_pier',
  ];
  const bIdSet = new Set(BUILDINGS.map((b) => b.id));
  const missingRequiredBuildings = requiredBuildingIds.filter((id) => !bIdSet.has(id));

  // Check material sharing in buildings.ts
  const buildingsSrc = fs.readFileSync('src/world/buildings.ts', 'utf8');
  const usesMaterialCache = /materialCache|wallMatCache|getSharedWallMaterial|sharedMat/i.test(buildingsSrc);

  // Satellite imagery integration metrics
  const satTextures = [
    'public/textures/ucsd_splatmap.png',
    'public/textures/ucsd_canopy_mask.png',
    'public/textures/ucsd_shore_dist.png',
  ];
  const satTexturesPresent = satTextures.filter((p) => fs.existsSync(p));
  const buildingsWithRoofColor = BUILDINGS.filter((b) => typeof b.roofColor === 'number').length;
  const buildingsWithSolarArray = BUILDINGS.filter((b) => Boolean(b.hasSolarArray)).length;
  const canopyMod = await loadTsModule('src/world/satelliteCanopyData.ts');
  const eucalyptusCanopySample = canopyMod.sampleSatelliteCanopy(15, -118);

  // Portal collider clearance check
  let portalsTotal = 0;
  let portalsInsideCollider = [];
  let pilotChecks = null;
  let runtimeCheckError = null;
  try {
    const THREE = await import('three');
    const bMod = await loadTsModule('src/world/buildings.ts');
    const physics = await loadTsModule('src/game/physics.ts');
    const { PRICE_WEST_COURTYARD_FEATURES, PRICE_WEST_TERRACE_ROUTES, PRICE_WEST_BALCONY_Y, PRICE_WEST_CASCADE_ROUTE } =
      await loadTsModule('src/world/priceCenterWest.ts');
    const dummyTex = new THREE.CanvasTexture({ width: 16, height: 16 });
    const dummyTextures = new Proxy({}, { get: () => dummyTex });
    const meshDirectory = 'public/building-meshes';
    const meshIndex = JSON.parse(fs.readFileSync(path.join(meshDirectory, 'index.json'), 'utf8'));
    const westAsset = meshIndex.buildings.find(({ id }) => id === 'price_center_west');
    const westMeshes = new Map();
    if (westAsset) {
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
      const file = fs.readFileSync(path.join(meshDirectory, westAsset.file));
      const { scene } = await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), '');
      scene.name = 'survey_mesh_price_center_west';
      westMeshes.set(westAsset.id, { asset: westAsset, group: scene });
    }
    const built = bMod.buildCampusBuildings(BUILDINGS, dummyTextures, undefined, westMeshes);
    const builtPaths = bMod.buildCampusPaths(PATHS, dummyTextures);
    const colliders = [...builtPaths.colliders, ...built.colliders];
    const stairwaysWithoutTreads = PATHS.filter((route) => route.stairs &&
      !builtPaths.group.getObjectByName(`path_${route.id}`)?.children.length).map(({ id }) => id);
    const classSeats = builtPaths.group.getObjectByName('library_walk_concrete_seats');
    const classPlaques = builtPaths.group.getObjectByName('library_walk_class_years');
    const classSeatColliders = builtPaths.colliders.filter(({ id }) => /^library_walk_dentil_\d{4}$/.test(id));
    const libraryWalkDentils = {
      seats: classSeats?.count ?? 0,
      plaques: (classPlaques?.geometry.index?.count ?? 0) / 6,
      classOrder: classSeatColliders.length === libraryWalkSurvey.pads.length &&
        libraryWalkSurvey.lastClassYear - libraryWalkSurvey.firstClassYear + 1 === libraryWalkSurvey.pads.length &&
        classSeatColliders.every((seat, index) => {
          const [x, z] = libraryWalkSurvey.pads[index];
          return seat.id === `library_walk_dentil_${libraryWalkSurvey.firstClassYear + index}` &&
            Math.hypot(seat.cx - x, seat.cz - z) < 0.01 &&
            (index === 0 || classSeatColliders[index - 1].cz < seat.cz);
        }),
    };
    portalsTotal = built.portals.length;
    for (const p of built.portals) {
      for (const c of built.colliders) {
        const dx = p.worldPos.x - c.cx;
        const dz = p.worldPos.z - c.cz;
        const cos = Math.cos(c.rotY);
        const sin = Math.sin(c.rotY);
        const lx = dx * cos - dz * sin;
        const lz = dx * sin + dz * cos;
        const py = p.worldPos.y + 0.9;
        if (Math.abs(lx) < c.halfW && Math.abs(lz) < c.halfD && py >= c.cy - c.halfH && py <= c.cy + c.halfH) {
          portalsInsideCollider.push({ portal: p.spec.id, collider: c.id });
          break;
        }
      }
    }
    const approaches = built.portals.filter((portal) => PILOT_IDS.has(portal.spec.buildingId)).map((portal) => {
      const { worldPos: goal, worldYawRad: yaw } = portal;
      const x = goal.x + 4 * Math.sin(yaw);
      const z = goal.z + 4 * Math.cos(yaw);
      return {
        portal: portal.spec.id,
        reached: checkApproach({ x, y: sampleElevation(x, z), z }, goal, colliders, physics),
      };
    });
    // The reference map shows an open plaza between the two West volumes.
    const plazaStart = { x: 52, z: 157, y: sampleElevation(52, 157) };
    const westPlazaTraversable = checkApproach(plazaStart, { x: 86, z: 140.6 }, colliders, physics);
    const { westX, eastX, z: cascadeZ } = PRICE_WEST_CASCADE_ROUTE;
    const [westEnd, eastEnd] = [westX - 1, eastX + 1].map((x) => ({
      x, z: cascadeZ, y: sampleElevation(x, cascadeZ),
    }));
    const westCascadeWalkable = checkApproach(westEnd, eastEnd, colliders, physics) &&
      checkApproach(eastEnd, westEnd, colliders, physics);
    const courtyard = built.group.getObjectByName('price_center_west_courtyard');
    const westMissingFeatures = PRICE_WEST_COURTYARD_FEATURES.filter((name) => {
      if (westAsset && name === 'curved_ballroom_glazing') return false;
      const root = courtyard?.getObjectByName(name);
      const bounds = root && new THREE.Box3().setFromObject(root);
      return !bounds || bounds.isEmpty();
    });
    const ballroom = courtyard?.getObjectByName('curved_ballroom_glazing');
    const ballroomBounds = ballroom && new THREE.Box3().setFromObject(ballroom);
    // The main footprint turns from its east wall toward the south wing here.
    const westShell = westMeshes.get('price_center_west')?.group;
    westShell?.updateWorldMatrix(true, true);
    const atriumGlass = westShell?.getObjectByName('west_union')?.children.find(
      (child) => child.material?.name === 'Curtain wall glass'
    );
    // The food court's north doors (z about 126) share this glass, so measure only the ballroom side.
    const atriumBounds = atriumGlass && new THREE.Box3();
    if (atriumGlass) {
      const vertex = new THREE.Vector3();
      const positions = atriumGlass.geometry.getAttribute('position');
      for (let i = 0; i < positions.count; i++) {
        vertex.fromBufferAttribute(positions, i).applyMatrix4(atriumGlass.matrixWorld);
        if (vertex.z > 140) atriumBounds.expandByPoint(vertex);
      }
    }
    const westGlazingAtElbow = westAsset ? Boolean(atriumBounds &&
      atriumBounds.min.x < 81 && atriumBounds.max.x > 90 &&
      atriumBounds.min.z > 158 && atriumBounds.max.z > 173) : Boolean(ballroomBounds &&
      ballroomBounds.min.x < 81 && ballroomBounds.max.x > 90 &&
      ballroomBounds.min.z > 157 && ballroomBounds.max.z > 173);
    const balconyY = PRICE_WEST_BALCONY_Y;
    const westStairs = PRICE_WEST_TERRACE_ROUTES.map(({ start: [x, z], up }) =>
      checkApproach({ x, z, y: sampleElevation(x, z) }, { x: up[0], z: up[2], y: balconyY }, colliders, physics));
    const westGalleryRoutes = PRICE_WEST_TERRACE_ROUTES.map(({ up, then }) => {
      const points = [[up[0], up[2]], ...then].map(([x, z]) => ({ x, z, y: balconyY }));
      return points.slice(1).every((point, index) => checkApproach(points[index], point, colliders, physics));
    });
    const westNorthGallery = physics.sampleWalkableElevation(71.8, 136.6, colliders, balconyY + 0.2) >= balconyY - 0.05;
    const models = PILOT_MODELS.map(({ id, group, recipeGroup, parts, height, texture }) => {
      let volumes = built.group.children.filter((child) => child.name === group || child.name.startsWith(group + '_part_'));
      if (volumes.length === 0 && recipeGroup) {
        volumes = built.group.children.filter((child) => child.name === recipeGroup);
      }
      if (id === 'price_center_west' && westShell) volumes = westShell.children;
      const base = id === 'price_center_west' && westShell ? westShell :
        volumes.find((volume) => volume.name === group || volume.name === recipeGroup);
      const roof = id === 'price_center_west' && westShell
        ? volumes.flatMap((volume) => volume.children.filter(({ material }) => material?.name === 'Price West roof'))
        : volumes;
      const top = roof.length > 0 ? Math.max(...roof.map((volume) => new THREE.Box3().setFromObject(volume).max.y)) : NaN;
      const renderedHeight = top - (base?.position.y ?? 0);
      return {
        id,
        modeledParts: volumes.length,
        expectedParts: parts,
        modelHeightMeters: Number.isFinite(renderedHeight) ? +renderedHeight.toFixed(2) : null,
        heightWithinTolerance: Math.abs(renderedHeight - height) <= (id === 'geisel' ? 0.02 : 0.56),
        texturePresent: fs.existsSync(path.join('public', 'textures', 'campus', texture + '.webp')),
      };
    });
    const ground = JSON.parse(fs.readFileSync(PILOT_GROUND_PATH, 'utf8'));
    pilotChecks = {
      approaches,
      stairwaysWithoutTreads,
      libraryWalkDentils,
      westPlazaTraversable,
      westCascadeWalkable,
      westMissingFeatures,
      westGlazingAtElbow,
      westStairs,
      westGalleryRoutes,
      westNorthGallery,
      models,
      groundControl: ground.points.map(({ name, x, z, surveyedGroundMeters }) => ({
        name,
        surveyedGroundMeters,
        gameGroundMeters: +(sampleElevation(x, z) + ORIGIN_ASL_METERS).toFixed(3),
      })),
    };
    dummyTex.dispose();
  } catch (e) {
    runtimeCheckError = e instanceof Error ? e.message : String(e);
  }

  // 4. Typecheck + Build check
  let typecheckOk = false;
  let buildOk = false;
  let buildError = null;
  try {
    execSync('npm run typecheck', { stdio: 'pipe' });
    typecheckOk = true;
    execSync('npm run build', { stdio: 'pipe' });
    buildOk = true;
  } catch (err) {
    buildError = (String(err.stderr ?? '').trim() || String(err.stdout ?? '').trim() || err.message).slice(0, 600);
  }

  const meanCentroidErr =
    centroidErrors.length > 0
      ? centroidErrors.reduce((s, v) => s + v, 0) / centroidErrors.length
      : null;

  const report = {
    timestamp: new Date().toISOString(),
    buildHealth: {
      typecheckOk,
      buildOk,
      buildError,
      usesMaterialCache,
    },
    elevationMetrics: {
      originAslMeters: ORIGIN_ASL_METERS,
      demGeiselAslMeters: dem.geiselAslMeters,
      oceanY: OCEAN_Y,
      geiselOriginY: +geiselOriginY.toFixed(3),
      rmseAllMeters: +rmseAll.toFixed(2),
      rmseLandMeters: +rmseLand.toFixed(2),
      maxAbsErrorMeters: +maxAbsErr.toFixed(2),
      maxErrPoint,
      dem1m: dem1mMetrics,
    },
    treeInventoryMetrics,
    buildingMetrics: {
      totalBuildings: BUILDINGS.length,
      namedBuildings: namedInWorld.length,
      lidarMatchedBuildings,
      osmTaggedHeightBuildings,
      buildingsWithPolygonFootprint: buildingsWithFootprint,
      polygonCoveragePct: +((buildingsWithFootprint / Math.max(1, BUILDINGS.length)) * 100).toFixed(1),
      osmNamedTotal: osmNamed.length,
      osmNamedMatched: matchedOsmNamed,
      osmNamedCoveragePct: +((matchedOsmNamed / Math.max(1, osmNamed.length)) * 100).toFixed(1),
      meanCentroidErrorMeters: meanCentroidErr !== null ? +meanCentroidErr.toFixed(2) : null,
      overlappingBuildingPairsCount: overlappingPairs.length,
      overlappingSample: overlappingPairs.slice(0, 10),
      steepSlopeRiskCount: steepSlopeBuildings.length,
      steepSlopeSample: steepSlopeBuildings.slice(0, 10),
      unmatchedNotableCount: unmatchedNotable.length,
      unmatchedNotableSample: unmatchedNotable.slice(0, 12),
      byDistrict,
      missingRequiredBuildings,
      portalsTotal,
      portalsInsideColliderCount: portalsInsideCollider.length,
      portalsInsideColliderSample: portalsInsideCollider.slice(0, 8),
    },
    runtimeCheckError,
    pilotChecks,
    centralMap,
    satelliteMetrics: {
      runtimeTexturesPresent: satTexturesPresent.length,
      runtimeTexturesExpected: satTextures.length,
      buildingsWithRoofColor,
      buildingsWithSolarArray,
      eucalyptusCanyonCanopyDensity: +eucalyptusCanopySample.toFixed(3),
    },
    pathMetrics: {
      totalPaths: PATHS.length,
      mappedStairways: PATHS.filter((route) => route.stairs).length,
      totalPathKm: +(totalPathMeters / 1000).toFixed(2),
      missingTrafficRoutes,
    },
  };

  console.log(JSON.stringify(report, null, 2));
  if (!buildOk || runtimeCheckError ||
      !centralMap.libraryWalkConcrete || !centralMap.gilmanClearOfCampusInterior ||
      !centralMap.violetVAtMappedGrove || !centralMap.centralGroundPresent || centralMap.surveyedTrees < 200 ||
      !pilotChecks?.westPlazaTraversable || !pilotChecks.westCascadeWalkable || !pilotChecks.libraryWalkDentils.classOrder ||
      pilotChecks.libraryWalkDentils.seats !== libraryWalkSurvey.pads.length ||
      pilotChecks.libraryWalkDentils.plaques !== libraryWalkSurvey.pads.length ||
      !pilotChecks.westGlazingAtElbow || pilotChecks.westMissingFeatures.length ||
      pilotChecks.westStairs.some((reached) => !reached) ||
      pilotChecks.westGalleryRoutes.some((reached) => !reached) || !pilotChecks.westNorthGallery ||
      pilotChecks.stairwaysWithoutTreads.length || pilotChecks.approaches.length < 6 || pilotChecks.approaches.some(({ reached }) => !reached) ||
      pilotChecks.models.some((model) => model.modeledParts !== model.expectedParts ||
        !model.heightWithinTolerance || !model.texturePresent) ||
      portalsInsideCollider.some(({ portal }) => pilotChecks.approaches.some((a) => a.portal === portal))) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
