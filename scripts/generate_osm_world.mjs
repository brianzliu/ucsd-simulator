#!/usr/bin/env node
/**
 * Generates src/world/osmBuildings.ts and src/world/osmPaths.ts from:
 *   - data/raw/osm_ucsd.json
 *   - map-agents/resources/build_config.json
 *   - map-agents/resources/style_mapping_rules.json
 *   - Curated BUILDINGS / DISTRICTS / PATHS in src/world/campusData.ts
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';

const OSM_PATH = path.resolve('data/raw/osm_ucsd.json');
const SAT_FEATURES_PATH = path.resolve('data/raw/satellite_building_features.json');
const LIDAR_HEIGHTS_PATH = path.resolve('data/raw/lidar_building_heights.json');
const BUILD_CONFIG_PATH = path.resolve('map-agents/resources/build_config.json');
const STYLE_RULES_PATH = path.resolve('map-agents/resources/style_mapping_rules.json');
const OUT_BUILDINGS_PATH = path.resolve('src/world/osmBuildings.ts');
const OUT_PATHS_PATH = path.resolve('src/world/osmPaths.ts');

const ORIGIN_GEO = { lat: 32.88116, lon: -117.23765 };
const METERS_PER_DEG_LAT = 110900;
const METERS_PER_DEG_LON = 93480;

function geoToWorld(coord) {
  return {
    x: (coord.lon - ORIGIN_GEO.lon) * METERS_PER_DEG_LON,
    z: -(coord.lat - ORIGIN_GEO.lat) * METERS_PER_DEG_LAT,
  };
}

function normName(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function slugify(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 36);
}

function pointInPolygon2D(px, pz, poly) {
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

function polygonArea2D(poly) {
  let area = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    area += a.x * b.z - b.x * a.z;
  }
  return Math.abs(area) * 0.5;
}

function distPointToPolyEdges(px, pz, poly) {
  let minD = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lenSq = dx * dx + dz * dz;
    const t = lenSq < 1e-8 ? 0 : Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / lenSq));
    const d = Math.hypot(px - (a.x + t * dx), pz - (a.z + t * dz));
    if (d < minD) minD = d;
  }
  return minD;
}

function centroidOfPolygon(poly) {
  const pts = poly.map(geoToWorld);
  let area2 = 0;
  let cx = 0;
  let cz = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const cross = a.x * b.z - b.x * a.z;
    area2 += cross;
    cx += (a.x + b.x) * cross;
    cz += (a.z + b.z) * cross;
  }
  if (Math.abs(area2) > 1e-3) {
    const wx = cx / (3 * area2);
    const wz = cz / (3 * area2);
    if (pointInPolygon2D(wx, wz, pts)) {
      return worldToGeo(wx, wz);
    }
  }

  let lat = 0;
  let lon = 0;
  for (const p of poly) {
    lat += p.lat;
    lon += p.lon;
  }
  const avgGeo = {
    lat: +(lat / poly.length).toFixed(6),
    lon: +(lon / poly.length).toFixed(6),
  };
  const avgW = geoToWorld(avgGeo);
  if (pointInPolygon2D(avgW.x, avgW.z, pts)) {
    return avgGeo;
  }

  // Scanline interior fallback for concave U/C polygons
  const zAvg = avgW.z;
  const xs = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    if ((a.z <= zAvg && b.z > zAvg) || (b.z <= zAvg && a.z > zAvg)) {
      xs.push(a.x + ((zAvg - a.z) / (b.z - a.z)) * (b.x - a.x));
    }
  }
  xs.sort((u, v) => u - v);
  if (xs.length >= 2) {
    return worldToGeo((xs[0] + xs[1]) * 0.5, zAvg);
  }
  return avgGeo;
}

/** Loads curated BUILDINGS, DISTRICTS, PATHS from campusData.ts plus sampleElevation from terrain.ts */
async function loadCuratedCampusData() {
  const tmpOut = path.resolve('.tmp_curated_campus.mjs');
  const tmpTerrain = path.resolve('.tmp_terrain_mod.mjs');
  const stubPlugin = {
    name: 'stub-osm-generated',
    setup(build) {
      build.onResolve({ filter: /^\.\/osmBuildings$/ }, () => ({
        path: 'stub:osmBuildings',
        namespace: 'stub-osm',
      }));
      build.onResolve({ filter: /^\.\/osmPaths$/ }, () => ({
        path: 'stub:osmPaths',
        namespace: 'stub-osm',
      }));
      build.onLoad({ filter: /.*/, namespace: 'stub-osm' }, (args) => ({
        contents:
          args.path === 'stub:osmBuildings'
            ? 'export const OSM_BUILDINGS = [];'
            : 'export const OSM_PATHS = [];',
        loader: 'js',
      }));
    },
  };

  await esbuild.build({
    entryPoints: [path.resolve('src/world/campusData.ts')],
    outfile: tmpOut,
    bundle: true,
    format: 'esm',
    platform: 'node',
    external: ['three'],
    plugins: [stubPlugin],
    logLevel: 'silent',
  });

  await esbuild.build({
    entryPoints: [path.resolve('src/world/terrain.ts')],
    outfile: tmpTerrain,
    bundle: true,
    format: 'esm',
    platform: 'node',
    external: ['three'],
    logLevel: 'silent',
  });

  try {
    const mod = await import(`${pathToFileURL(tmpOut).href}?t=${Date.now()}`);
    const terrainMod = await import(`${pathToFileURL(tmpTerrain).href}?t=${Date.now()}`);
    return {
      BUILDINGS: mod.BUILDINGS || [],
      DISTRICTS: mod.DISTRICTS || [],
      PATHS: mod.PATHS || [],
      sampleElevation: terrainMod.sampleElevation,
    };
  } finally {
    if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut);
    if (fs.existsSync(tmpTerrain)) fs.unlinkSync(tmpTerrain);
  }
}

/** Distance from world point (px, pz) to an oriented bounding box (cx, cz, halfW, halfD, rotY) */
function distanceToObb(px, pz, box) {
  const dx = px - box.cx;
  const dz = pz - box.cz;
  const c = Math.cos(box.rotY);
  const s = Math.sin(box.rotY);
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  const ox = Math.max(0, Math.abs(lx) - box.halfW);
  const oz = Math.max(0, Math.abs(lz) - box.halfD);
  return Math.hypot(ox, oz);
}

/** Minimum-area oriented bounding box over polygon edge angles */
function computeOrientedBBox(worldPts, center) {
  const rel = worldPts.map((p) => ({ x: p.x - center.x, z: p.z - center.z }));
  let bestArea = Infinity;
  let bestRotY = 0;
  let bestW = 10;
  let bestD = 10;

  for (let i = 0; i < rel.length; i++) {
    const a = rel[i];
    const b = rel[(i + 1) % rel.length];
    const edx = b.x - a.x;
    const edz = b.z - a.z;
    if (Math.hypot(edx, edz) < 0.25) continue;

    // Edge direction angle alpha -> rotY = -alpha aligns local +X with edge
    const alpha = Math.atan2(edz, edx);
    const rotY = -alpha;
    const c = Math.cos(rotY);
    const s = Math.sin(rotY);

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const p of rel) {
      const lx = p.x * c - p.z * s;
      const lz = p.x * s + p.z * c;
      if (lx < minX) minX = lx;
      if (lx > maxX) maxX = lx;
      if (lz < minZ) minZ = lz;
      if (lz > maxZ) maxZ = lz;
    }
    const w = maxX - minX;
    const d = maxZ - minZ;
    const area = w * d;
    if (area < bestArea) {
      bestArea = area;
      bestRotY = rotY;
      bestW = w;
      bestD = d;
    }
  }

  // Normalize rotationDeg to [-90, 90] and keep width >= depth cleanly when nearly square/aligned
  let deg = (bestRotY * 180) / Math.PI;
  while (deg > 90) {
    deg -= 90;
    [bestW, bestD] = [bestD, bestW];
  }
  while (deg <= -90) {
    deg += 90;
    [bestW, bestD] = [bestD, bestW];
  }

  return {
    width: Math.max(4, +bestW.toFixed(1)),
    depth: Math.max(4, +bestD.toFixed(1)),
    rotationDeg: +deg.toFixed(1),
  };
}

/** Simplify dense closed polygon rings (colinear/micro-segment pruning) while preserving shape */
function simplifyClosedPolygon(polyGeo, toleranceMeters = 0.45) {
  if (polyGeo.length <= 8) {
    return polyGeo.map((p) => ({ lat: +p.lat.toFixed(6), lon: +p.lon.toFixed(6) }));
  }

  const pts = polyGeo.map((g) => ({ geo: g, w: geoToWorld(g) }));
  const kept = [];
  const n = pts.length;

  for (let i = 0; i < n; i++) {
    const prev = kept.length > 0 ? kept[kept.length - 1] : pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];

    const segLen = Math.hypot(curr.w.x - prev.w.x, curr.w.z - prev.w.z);
    if (segLen < toleranceMeters && n - (i - kept.length) > 4) continue;

    // Perpendicular distance of curr from line prev->next
    const dx = next.w.x - prev.w.x;
    const dz = next.w.z - prev.w.z;
    const len = Math.hypot(dx, dz);
    if (len > 1e-4) {
      const perp = Math.abs((curr.w.x - prev.w.x) * dz - (curr.w.z - prev.w.z) * dx) / len;
      if (perp < toleranceMeters * 0.6 && pts.length > 10) {
        continue;
      }
    }
    kept.push(curr);
  }

  const finalPts = kept.length >= 4 ? kept : pts;
  return finalPts.map((p) => ({
    lat: +p.geo.lat.toFixed(6),
    lon: +p.geo.lon.toFixed(6),
  }));
}

/**
 * Finds an exterior doorway offset outside both the polygon footprint and its physics collider(s),
 * testing all 4 cardinal facades and preferring the facade whose ground elevation best matches baseY.
 */
function decomposeLocalPolygonBoxes(cWorld, rotY, polyWorld) {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const localPoly = polyWorld.map((w) => {
    const dx = w.x - cWorld.x;
    const dz = w.z - cWorld.z;
    return { x: dx * c - dz * s, z: dx * s + dz * c };
  });

  let minLx = Infinity;
  let maxLx = -Infinity;
  let minLz = Infinity;
  let maxLz = -Infinity;
  for (const lp of localPoly) {
    if (lp.x < minLx) minLx = lp.x;
    if (lp.x > maxLx) maxLx = lp.x;
    if (lp.z < minLz) minLz = lp.z;
    if (lp.z > maxLz) maxLz = lp.z;
  }

  const localW = Math.max(2, maxLx - minLx);
  const localD = Math.max(2, maxLz - minLz);
  const localCx = (minLx + maxLx) * 0.5;
  const localCz = (minLz + maxLz) * 0.5;
  const fillRatio = polygonArea2D(localPoly) / Math.max(1, localW * localD);
  const isSingleObb = fillRatio >= 0.76 || localPoly.length <= 5;

  const stripBoxes = [];
  if (!isSingleObb) {
    const cols = Math.max(3, Math.min(14, Math.round(localW / 4.5)));
    const rows = Math.max(3, Math.min(14, Math.round(localD / 4.5)));
    const cellW = localW / cols;
    const cellD = localD / rows;
    for (let r = 0; r < rows; r++) {
      const zMin = minLz + r * cellD;
      const zMax = zMin + cellD;
      const czLocal = zMin + 0.5 * cellD;
      let runStart = -1;
      for (let col = 0; col <= cols; col++) {
        let filled = false;
        if (col < cols) {
          const xMin = minLx + col * cellW;
          const xMax = xMin + cellW;
          const cxLocal = xMin + 0.5 * cellW;
          for (const ox of [-0.38, 0, 0.38]) {
            for (const oz of [-0.38, 0, 0.38]) {
              if (pointInPolygon2D(cxLocal + ox * cellW, czLocal + oz * cellD, localPoly)) {
                filled = true;
                break;
              }
            }
            if (filled) break;
          }
          if (!filled) {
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
          stripBoxes.push({
            cx: minLx + (runStart + runCols * 0.5) * cellW,
            cz: czLocal,
            halfW: (runCols * cellW) * 0.5,
            halfD: cellD * 0.5,
          });
          runStart = -1;
        }
      }
    }
  } else {
    stripBoxes.push({
      cx: localCx,
      cz: localCz,
      halfW: localW * 0.5,
      halfD: localD * 0.5,
    });
  }

  return { localPoly, minLx, maxLx, minLz, maxLz, localW, localD, localCx, localCz, isSingleObb, stripBoxes };
}

function computePortalLocalOffset(
  polyGeo,
  center,
  rotationDeg,
  sampleElevation,
  selfId = '',
  neighborObstacles = []
) {
  const rotY = (rotationDeg * Math.PI) / 180;
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const cWorld = geoToWorld(center);
  const baseY = sampleElevation(cWorld.x, cWorld.z);

  const polyWorld = polyGeo.map((g) => geoToWorld(g));
  const { localPoly, minLx, maxLx, minLz, maxLz, localW, localD, localCx, localCz, isSingleObb, stripBoxes } =
    decomposeLocalPolygonBoxes(cWorld, rotY, polyWorld);

  const hitsNeighbor = (wx, wz) => {
    for (let i = 0; i < neighborObstacles.length; i++) {
      const nb = neighborObstacles[i];
      if (nb.id === selfId) continue;
      if (wx < nb.minX - 1.5 || wx > nb.maxX + 1.5 || wz < nb.minZ - 1.5 || wz > nb.maxZ + 1.5) {
        continue;
      }
      if (nb.colliderObbs) {
        for (let k = 0; k < nb.colliderObbs.length; k++) {
          if (distanceToObb(wx, wz, nb.colliderObbs[k]) < 1.1) {
            return true;
          }
        }
      } else if (nb.polyWorld) {
        if (pointInPolygon2D(wx, wz, nb.polyWorld) || distPointToPolyEdges(wx, wz, nb.polyWorld) < 1.1) {
          return true;
        }
      } else if (distanceToObb(wx, wz, nb.obb) < 1.1) {
        return true;
      }
    }
    return false;
  };

  const candidates = [];
  const pushCandidate = (lx, lz, yaw, prefPenalty) => {
    if (pointInPolygon2D(lx, lz, localPoly)) return;
    if (distPointToPolyEdges(lx, lz, localPoly) < 1.45) return;

    if (isSingleObb) {
      const ox = Math.max(0, Math.abs(lx - localCx) - localW * 0.5);
      const oz = Math.max(0, Math.abs(lz - localCz) - localD * 0.5);
      if (Math.hypot(ox, oz) < 1.45) return;
    } else {
      for (const sb of stripBoxes) {
        const ox = Math.max(0, Math.abs(lx - sb.cx) - sb.halfW);
        const oz = Math.max(0, Math.abs(lz - sb.cz) - sb.halfD);
        if (Math.hypot(ox, oz) < 1.2) return;
      }
    }

    const wx = cWorld.x + lx * c + lz * s;
    const wz = cWorld.z - lx * s + lz * c;
    const groundY = sampleElevation(wx, wz);
    const elevDiff = Math.abs(groundY - baseY);
    const neighborPenalty = hitsNeighbor(wx, wz) ? 1000 : 0;
    candidates.push({
      localOffset: [+lx.toFixed(2), 0, +lz.toFixed(2)],
      facingYawRad: +yaw.toFixed(4),
      score: neighborPenalty + elevDiff + prefPenalty * 0.25,
    });
  };

  for (const frac of [0, 0.15, -0.15, 0.3, -0.3, 0.45, -0.45]) {
    const tx = localCx + frac * localW;
    let maxZ = -Infinity;
    let minZ = Infinity;
    for (let i = 0; i < localPoly.length; i++) {
      const a = localPoly[i];
      const b = localPoly[(i + 1) % localPoly.length];
      if ((a.x <= tx && b.x >= tx) || (b.x <= tx && a.x >= tx)) {
        const dx = b.x - a.x;
        if (Math.abs(dx) < 1e-6) continue;
        const t = (tx - a.x) / dx;
        if (t >= 0 && t <= 1) {
          const zHit = a.z + t * (b.z - a.z);
          if (zHit > maxZ) maxZ = zHit;
          if (zHit < minZ) minZ = zHit;
        }
      }
    }
    if (maxZ > -Infinity) pushCandidate(tx, maxZ + 1.85, 0, Math.abs(frac));
    if (minZ < Infinity) pushCandidate(tx, minZ - 1.85, Math.PI, Math.abs(frac) + 0.05);

    const tz = localCz + frac * localD;
    let maxX = -Infinity;
    let minX = Infinity;
    for (let i = 0; i < localPoly.length; i++) {
      const a = localPoly[i];
      const b = localPoly[(i + 1) % localPoly.length];
      if ((a.z <= tz && b.z >= tz) || (b.z <= tz && a.z >= tz)) {
        const dz = b.z - a.z;
        if (Math.abs(dz) < 1e-6) continue;
        const t = (tz - a.z) / dz;
        if (t >= 0 && t <= 1) {
          const xHit = a.x + t * (b.x - a.x);
          if (xHit > maxX) maxX = xHit;
          if (xHit < minX) minX = xHit;
        }
      }
    }
    if (maxX > -Infinity) pushCandidate(maxX + 1.85, tz, Math.PI / 2, Math.abs(frac) + 0.02);
    if (minX < Infinity) pushCandidate(minX - 1.85, tz, -Math.PI / 2, Math.abs(frac) + 0.02);
  }

  // Outer-OBB face fallbacks (guaranteed outside both polygon and collider)
  pushCandidate(localCx, maxLz + 1.85, 0, 1.0);
  pushCandidate(localCx, minLz - 1.85, Math.PI, 1.05);
  pushCandidate(maxLx + 1.85, localCz, Math.PI / 2, 1.02);
  pushCandidate(minLx - 1.85, localCz, -Math.PI / 2, 1.02);

  candidates.sort((a, b) => a.score - b.score);
  if (candidates.length > 0) {
    return {
      localOffset: candidates[0].localOffset,
      facingYawRad: candidates[0].facingYawRad,
    };
  }

  return {
    localOffset: [+localCx.toFixed(2), 0, +(maxLz + 1.85).toFixed(2)],
    facingYawRad: 0,
  };
}

function assignDistrict(coord, name, districts) {
  const worldPt = geoToWorld(coord);
  const lower = (name || '').toLowerCase();

  // East Campus east of I-5 (Jacobs Medical, Thornton, Campus Point, Mesa Housing, Scripps East garages)
  if (
    worldPt.x > 835 - 0.08 * worldPt.z ||
    coord.lon > -117.2292 ||
    /east campus|jacobs medical|thornton|sulpizio|perlman|altman|one miramar|campus point/.test(lower)
  ) {
    return 'east_campus';
  }

  // SIO coastal & marine biology district (west of Torrey Pines bluffs / matching SIO landmarks)
  if (
    coord.lon < -117.247 ||
    /scripps|hubbs|nierenberg|vaughan|eckart|ritter|scholander|sverdrup|sumner|igpp|birch|aquarium|isaacs|keck|mesom|deep sea/.test(
      lower
    )
  ) {
    return 'sio';
  }

  // Pepper Canyon & Matthews neighborhood
  if (
    /pepper canyon|foodworx|prebys|strauss|triton parking/.test(lower) ||
    (worldPt.x >= 180 && worldPt.x <= 780 && worldPt.z >= 220 && worldPt.z <= 480)
  ) {
    return 'pepper_canyon';
  }

  let bestInside = null;
  let bestRatio = Infinity;
  let nearestId = 'central';
  let nearestDist = Infinity;

  for (const d of districts) {
    const dw = geoToWorld(d.center);
    const dist = Math.hypot(worldPt.x - dw.x, worldPt.z - dw.z);
    if (dist < nearestDist) {
      nearestDist = dist;
      nearestId = d.id;
    }
    const ratio = dist / Math.max(1, d.radiusMeters);
    if (ratio <= 1.15 && ratio < bestRatio) {
      bestRatio = ratio;
      bestInside = d.id;
    }
  }
  return bestInside || nearestId;
}

function makeShortName(name) {
  if (!name) return 'Building';
  const cleaned = name
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= 18) return cleaned;
  const words = cleaned.split(' ').filter((w) => !['of', 'and', 'the', 'for', 'at'].includes(w.toLowerCase()));
  return words.slice(0, 2).join(' ').slice(0, 18);
}

const CURATED_ALIAS_PATTERNS = {
  geisel: [/\bgeisel library\b/],
  price_center_west: [/\bprice center\b/],
  price_center_east: [/\bprice center\b/],
  jacobs_hall: [/\bjacobs hall\b/],
  rimac_arena: [/\brimac arena\b/],
  york_hall: [/\byork hall\b/],
  galbraith_hall: [/\bgalbraith hall\b/],
  rady_otterson: [/\botterson hall\b/, /\brady school\b/],
  sme_building: [/\bstructural and materials engineering\b/],
  erc_great_hall: [/\bgreat hall\b/],
  canyonview_aquatics: [/\bcanyonview aquatics\b/],
  applied_physics_math: [/\bapplied physics and math/],
  sio_hubbs_hall: [/^hubbs hall$/],
};

function isCuratedNameMatch(obNorm, cb) {
  if (!obNorm || obNorm.length < 3) return false;

  const aliases = CURATED_ALIAS_PATTERNS[cb.id];
  if (aliases && aliases.some((rx) => rx.test(obNorm))) {
    return true;
  }

  const cbNorm = cb.normName;
  const cbShort = cb.normShort;
  if (obNorm === cbNorm) return true;
  if (cbShort.length >= 4 && obNorm === cbShort) return true;

  // Require >= 6 chars for substring inclusion and avoid generic words like 'hall' or 'center'
  if (obNorm.length >= 6 && cbNorm.includes(obNorm) && !cb.isLandmark) return true;
  if (cbNorm.length >= 6 && obNorm.includes(cbNorm)) return true;

  return false;
}

function isCuratedDuplicate(ob, obWorld, curatedBoxes, bCfg) {
  const thresholdMeters = bCfg.landmarkOverlapThresholdMeters ?? 24;
  const nameDedupeRadius = bCfg.curatedNameDedupeRadiusMeters ?? 650;
  const requireNameMatch = bCfg.requireNameMatchForNamedProximityDedupe ?? true;
  const obNorm = normName(ob.name);

  for (const cb of curatedBoxes) {
    // Direct 1:1 OSM counterpart attached on curated entry
    if (cb.osmId) {
      if (ob.osmId === cb.osmId) return cb.id;
      // Do not allow an aligned 1:1 curated building to swallow a different named OSM building
      if (ob.name) continue;
    }

    const distCenter = Math.hypot(obWorld.x - cb.cx, obWorld.z - cb.cz);

    if (ob.name && requireNameMatch) {
      if (distCenter < nameDedupeRadius && isCuratedNameMatch(obNorm, cb)) {
        return cb.id;
      }
      // Only drop a distinct named building by proximity if it physically lies inside a landmarkKind footprint interior
      if (cb.isLandmark && distanceToObb(obWorld.x, obWorld.z, cb) === 0) {
        return cb.id;
      }
      continue;
    }

    // Unnamed OSM building (or proximity dedupe without name check)
    if (distCenter < thresholdMeters) {
      return cb.id;
    }
    const obbThreshold = cb.isLandmark ? 4 : 1;
    if (distanceToObb(obWorld.x, obWorld.z, cb) < obbThreshold) {
      return cb.id;
    }
  }
  return null;
}

function rdpSimplifyWorld(pts, toleranceMeters) {
  if (pts.length <= 2) return pts;
  const first = pts[0];
  const last = pts[pts.length - 1];
  const dx = last.w.x - first.w.x;
  const dz = last.w.z - first.w.z;
  const len = Math.hypot(dx, dz);

  let maxDist = -1;
  let maxIdx = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i].w;
    const dist =
      len > 1e-4
        ? Math.abs((p.x - first.w.x) * dz - (p.z - first.w.z) * dx) / len
        : Math.hypot(p.x - first.w.x, p.z - first.w.z);
    if (dist > maxDist) {
      maxDist = dist;
      maxIdx = i;
    }
  }

  if (maxDist > toleranceMeters) {
    const left = rdpSimplifyWorld(pts.slice(0, maxIdx + 1), toleranceMeters);
    const right = rdpSimplifyWorld(pts.slice(maxIdx), toleranceMeters);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

function pointToSegmentDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

function samplePolylinePoints(ptsWorld, stepMeters = 8) {
  const sampled = [];
  for (let i = 0; i < ptsWorld.length - 1; i++) {
    const a = ptsWorld[i];
    const b = ptsWorld[i + 1];
    const dist = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(1, Math.ceil(dist / stepMeters));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      sampled.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
    }
  }
  if (ptsWorld.length > 0) {
    sampled.push(ptsWorld[ptsWorld.length - 1]);
  }
  return sampled;
}

function isPathNearCurated(ptsWorld, curatedPathsWorld, maxOverlapRatio = 0.65, nearMeters = 10) {
  const sampled = samplePolylinePoints(ptsWorld, 8);
  if (sampled.length === 0) return false;
  let nearCount = 0;
  for (const p of sampled) {
    let minDist = Infinity;
    for (const cp of curatedPathsWorld) {
      for (let i = 0; i < cp.length - 1; i++) {
        const d = pointToSegmentDist(p.x, p.z, cp[i].x, cp[i].z, cp[i + 1].x, cp[i + 1].z);
        if (d < minDist) minDist = d;
        if (minDist <= nearMeters) break;
      }
      if (minDist <= nearMeters) break;
    }
    if (minDist <= nearMeters) nearCount++;
  }
  return nearCount / sampled.length >= maxOverlapRatio;
}

function isInCampusCore(pt, campusCoreBounds) {
  if (!campusCoreBounds) return true;
  for (const box of Object.values(campusCoreBounds)) {
    if (pt.x >= box.minX && pt.x <= box.maxX && pt.z >= box.minZ && pt.z <= box.maxZ) {
      return true;
    }
  }
  return false;
}

function generateBuildings(osm, cfg, styleRules, curatedBuildings, districts, sampleElevation) {
  const bCfg = cfg.buildings;
  const satFeatures = fs.existsSync(SAT_FEATURES_PATH)
    ? JSON.parse(fs.readFileSync(SAT_FEATURES_PATH, 'utf8')).features || {}
    : {};
  const lidarHeights = fs.existsSync(LIDAR_HEIGHTS_PATH)
    ? JSON.parse(fs.readFileSync(LIDAR_HEIGHTS_PATH, 'utf8')).byOsmId || {}
    : {};
  const storyH = bCfg.defaultStoryHeightMeters ?? 3.8;
  const maxUnleveledH = bCfg.maxUnleveledOsmHeightMeters ?? 36;
  const minArea = bCfg.minAreaSqM ?? 90;
  const maxBuildings = bCfg.maxBuildings ?? 750;
  const prioritizeCore = bCfg.prioritizeCoreCampus ?? true;
  const maxOffCampusUnnamed = bCfg.maxOffCampusUnnamedBuildings ?? 60;
  const coreBounds = bCfg.campusCoreBounds || null;

  const curatedBoxes = curatedBuildings.map((cb) => {
    const w = geoToWorld(cb.coord);
    return {
      id: cb.id,
      osmId: cb.osmId || null,
      normName: normName(cb.name),
      normShort: normName(cb.shortName),
      isLandmark: Boolean(cb.landmarkKind),
      cx: w.x,
      cz: w.z,
      halfW: cb.width * 0.5,
      halfD: cb.depth * 0.5,
      rotY: (cb.rotationDeg * Math.PI) / 180,
    };
  });

  const compiledKeywords = (styleRules.keywordOverrides || []).map((rule) => ({
    regex: new RegExp(rule.pattern, 'i'),
    style: rule.style,
    stories: rule.stories || null,
  }));
  const typeOverrides = styleRules.buildingTypeOverrides || {};

  const campusTypes = new Set([
    'university',
    'college',
    'hospital',
    'parking',
    'dormitory',
    'apartments',
    'commercial',
    'retail',
    'hotel',
    'school',
    'grandstand',
  ]);

  // Filter & score candidates
  const candidates = [];
  for (const ob of osm.buildings) {
    if (!ob.polygon || ob.polygon.length < 3) continue;
    if ((ob.areaSqM || 0) < minArea) continue;
    if (!bCfg.includeUnnamedBuildings && !ob.name) continue;

    const centroid = centroidOfPolygon(ob.polygon);
    const obWorld = geoToWorld(centroid);
    const polyWorld = ob.polygon.map((g) => geoToWorld(g));

    // Skip anything far outside main playable terrain bounds
    if (obWorld.x < -2100 || obWorld.x > 1300 || obWorld.z < -1250 || obWorld.z > 1950) {
      continue;
    }

    const dupOf = isCuratedDuplicate(ob, obWorld, curatedBoxes, bCfg);
    if (dupOf) continue;

    const inCore = isInCampusCore(obWorld, coreBounds);
    const isNamed = Boolean(ob.name);
    const isCampusType = campusTypes.has(ob.buildingType);
    const isHouse = ob.buildingType === 'house' || ob.buildingType === 'garages';

    let priorityTier;
    if (prioritizeCore) {
      if (inCore && isNamed) priorityTier = 5;
      else if (isNamed) priorityTier = 4;
      else if (inCore && isCampusType) priorityTier = 3;
      else if (inCore && !isHouse) priorityTier = 2;
      else if (!isHouse) priorityTier = 1;
      else priorityTier = 0;
    } else {
      priorityTier = isNamed ? 3 : isCampusType ? 2 : isHouse ? 0 : 1;
    }

    candidates.push({
      ob,
      centroid,
      obWorld,
      polyWorld,
      inCore,
      priorityTier,
    });
  }

  // Sort: core/named first, then core campus building types, then larger area
  candidates.sort((a, b) => {
    if (b.priorityTier !== a.priorityTier) return b.priorityTier - a.priorityTier;
    return (b.ob.areaSqM || 0) - (a.ob.areaSqM || 0);
  });

  const selected = [];
  const selectedMeta = [];
  const usedIds = new Set();
  let offCampusUnnamedCount = 0;

  for (const cand of candidates) {
    if (selected.length >= maxBuildings) break;

    const { ob, centroid, obWorld, polyWorld, inCore } = cand;
    if (prioritizeCore && !inCore && !ob.name) {
      if (offCampusUnnamedCount >= maxOffCampusUnnamed) continue;
    }

    const obb = computeOrientedBBox(polyWorld, obWorld);
    const r = Math.max(obb.width, obb.depth) * 0.5;

    // Prevent OSM-to-OSM overlapping pairs (e.g. roof overlays or duplicate nested shells)
    let overlapsExisting = false;
    for (const prev of selectedMeta) {
      const dist = Math.hypot(obWorld.x - prev.x, obWorld.z - prev.z);
      if (dist < Math.min(r, prev.r) * 0.65 && dist < 20) {
        overlapsExisting = true;
        break;
      }
      if (ob.buildingType === 'roof' && dist < 12) {
        overlapsExisting = true;
        break;
      }
    }
    if (overlapsExisting) continue;

    if (prioritizeCore && !inCore && !ob.name) {
      offCampusUnnamedCount++;
    }

    const district = assignDistrict(centroid, ob.name, districts);
    const distRule = styleRules.districtRules[district] || styleRules.districtRules.central;

    let style = distRule.defaultStyle;
    let kwStories = null;
    const searchStr = `${ob.name || ''} ${ob.buildingType || ''} ${ob.amenity || ''}`;
    let matchedKeyword = false;
    for (const kw of compiledKeywords) {
      if (kw.regex.test(searchStr)) {
        style = kw.style;
        if (kw.stories) kwStories = kw.stories;
        matchedKeyword = true;
        break;
      }
    }
    if (!matchedKeyword && ob.buildingType && typeOverrides[ob.buildingType]) {
      const typeRule = typeOverrides[ob.buildingType];
      if (typeRule.style) style = typeRule.style;
      if (typeRule.stories) kwStories = typeRule.stories;
    }

    const defaultTypeStories = bCfg.defaultStoriesByType?.[ob.buildingType] ?? bCfg.defaultStoriesByType?.yes ?? 2;
    const lidar = lidarHeights[ob.osmId];
    const hasLidarHeight = Boolean(lidar && Number.isFinite(lidar.heightMeters) && lidar.heightMeters > 1.5);
    const hasValidLevels = Boolean(ob.levels && Number.isFinite(ob.levels) && ob.levels > 0);
    const hasValidHeight = Boolean(
      ob.heightMeters &&
        Number.isFinite(ob.heightMeters) &&
        ob.heightMeters > 1.5 &&
        (hasValidLevels || ob.heightMeters <= maxUnleveledH)
    );

    let stories;
    if (hasLidarHeight && lidar.levels) {
      stories = Math.max(1, Math.min(28, Math.round(lidar.levels)));
    } else if (hasLidarHeight) {
      stories = Math.max(1, Math.min(28, Math.round(lidar.heightMeters / storyH)));
    } else if (hasValidLevels) {
      stories = Math.max(1, Math.min(28, Math.round(ob.levels)));
    } else if (hasValidHeight) {
      stories = Math.max(1, Math.min(28, Math.round(ob.heightMeters / storyH)));
    } else if (kwStories) {
      stories = kwStories;
    } else {
      stories = defaultTypeStories;
    }

    const height = hasLidarHeight
      ? +Math.max(2.6, Math.min(85, lidar.heightMeters)).toFixed(1)
      : hasValidHeight
        ? +ob.heightMeters.toFixed(1)
        : +(stories * storyH).toFixed(1);
    const heightSource = hasLidarHeight ? 'ucsd_lidar' : hasValidHeight || hasValidLevels ? 'osm' : 'estimated';

    const osmNumId = String(ob.osmId || '').replace(/[^\d]/g, '') || String(selected.length);
    const nameSlug = ob.name ? slugify(ob.name) : `bldg`;
    let id = `osm_${nameSlug}_${osmNumId}`;
    if (usedIds.has(id)) id = `${id}_${selected.length}`;
    usedIds.add(id);

    const simplifiedFootprint = bCfg.enablePolygonExtrusion
      ? simplifyClosedPolygon(ob.polygon, 0.45)
      : undefined;

    const sat = satFeatures[ob.osmId];
    const name = ob.name || `OSM Building (${ob.buildingType || 'campus'})`;
    const shortName = ob.shortName || (ob.name ? makeShortName(ob.name) : 'Campus Bldg');

    selected.push({
      id,
      name,
      shortName,
      district,
      coord: centroid,
      width: obb.width,
      depth: obb.depth,
      height,
      rotationDeg: obb.rotationDeg,
      stories,
      style,
      primaryColor: Number(distRule.primaryColor),
      accentColor: Number(distRule.accentColor),
      glassColor: Number(distRule.glassColor),
      ...(simplifiedFootprint ? { footprint: simplifiedFootprint } : {}),
      osmId: ob.osmId,
      heightSource,
      ...(sat
        ? {
            roofColor: Number(sat.roofHex),
            roofKind: sat.roofKind,
            hasSolarArray: Boolean(sat.hasSolar),
          }
        : {}),
      doorPortals: [],
      description: ob.name
        ? `${ob.name} (OpenStreetMap ${ob.osmId}, ~${ob.areaSqM} m²).`
        : `UCSD campus structure (OpenStreetMap ${ob.osmId}, ~${ob.areaSqM} m²).`,
      _polyWorld: polyWorld,
      _rawPoly: ob.polygon,
      _buildingType: ob.buildingType,
      _rawName: ob.name,
    });

    selectedMeta.push({ x: obWorld.x, z: obWorld.z, r });
  }

  // Detect sub-plaza underground parking decks (e.g. Scholars Parking Structure beneath Sixth NTPLLN)
  const allNamedCenters = [
    ...curatedBuildings.map((b) => ({ id: b.id, pt: geoToWorld(b.coord) })),
    ...selected.filter((b) => b._rawName).map((b) => ({ id: b.id, pt: geoToWorld(b.coord) })),
  ];
  for (const b of selected) {
    if (b._buildingType === 'parking' && b._polyWorld && b._polyWorld.length >= 3) {
      let enclosedCount = 0;
      for (const other of allNamedCenters) {
        if (other.id === b.id) continue;
        if (pointInPolygon2D(other.pt.x, other.pt.z, b._polyWorld)) {
          enclosedCount++;
        }
      }
      if (enclosedCount >= 2) {
        b.stories = 1;
        b.height = 0.35;
      }
    }
  }

  // Build neighbor obstacle list (solid buildings only) matching buildings.ts actual colliders
  const buildObstacle = (b, polyWorld) => {
    const cw = geoToWorld(b.coord);
    const rotY = (b.rotationDeg * Math.PI) / 180;
    const c = Math.cos(rotY);
    const s = Math.sin(rotY);
    const obb = { cx: cw.x, cz: cw.z, halfW: b.width * 0.5, halfD: b.depth * 0.5, rotY };
    let colliderObbs = [obb];
    if (polyWorld && polyWorld.length >= 3) {
      const { stripBoxes } = decomposeLocalPolygonBoxes(cw, rotY, polyWorld);
      colliderObbs = stripBoxes.map((sb) => ({
        cx: cw.x + sb.cx * c + sb.cz * s,
        cz: cw.z - sb.cx * s + sb.cz * c,
        halfW: sb.halfW,
        halfD: sb.halfD,
        rotY,
      }));
    }
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const co of colliderObbs) {
      const ext = Math.hypot(co.halfW, co.halfD);
      if (co.cx - ext < minX) minX = co.cx - ext;
      if (co.cx + ext > maxX) maxX = co.cx + ext;
      if (co.cz - ext < minZ) minZ = co.cz - ext;
      if (co.cz + ext > maxZ) maxZ = co.cz + ext;
    }
    return { id: b.id, minX, maxX, minZ, maxZ, polyWorld: polyWorld || null, obb, colliderObbs };
  };

  const neighborObstacles = [
    ...curatedBuildings
      .filter((b) => b.height > 0.45)
      .map((b) => buildObstacle(b, b.footprint ? b.footprint.map(geoToWorld) : null)),
    ...selected
      .filter((b) => b.height > 0.45)
      .map((b) => buildObstacle(b, b._polyWorld)),
  ];

  // Pass 2: Place door portals cleanly outside both own collider and neighboring buildings
  for (const b of selected) {
    if (bCfg.enableDoorPortalsForNamedBuildings && b._rawName) {
      const portalPos = computePortalLocalOffset(
        b.footprint || b._rawPoly,
        b.coord,
        b.rotationDeg,
        sampleElevation,
        b.id,
        neighborObstacles
      );
      b.doorPortals.push({
        id: `${b.id}_main`,
        buildingId: b.id,
        label: `${b._rawName} Entrance`,
        localOffset: portalPos.localOffset,
        facingYawRad: portalPos.facingYawRad,
        interiorSceneId: `${b.id}_interior`,
        spawnPointId: 'main_foyer',
        status: 'coming_soon',
      });
    }
    delete b._polyWorld;
    delete b._rawPoly;
    delete b._buildingType;
    delete b._rawName;
  }

  return selected;
}

function worldToGeo(x, z) {
  return {
    lat: +(ORIGIN_GEO.lat - z / METERS_PER_DEG_LAT).toFixed(6),
    lon: +(ORIGIN_GEO.lon + x / METERS_PER_DEG_LON).toFixed(6),
  };
}

/** Liang-Barsky clip of segment (a -> b) to world AABB, returning clipped [p0, p1] or null */
function clipSegmentToBounds(ax, az, bx, bz, bounds) {
  const dx = bx - ax;
  const dz = bz - az;
  let t0 = 0;
  let t1 = 1;
  const checks = [
    [-dx, ax - bounds.minX],
    [dx, bounds.maxX - ax],
    [-dz, az - bounds.minZ],
    [dz, bounds.maxZ - az],
  ];
  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-9) {
      if (q < 0) return null;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return null;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return null;
        if (r < t1) t1 = r;
      }
    }
  }
  return [
    { x: ax + t0 * dx, z: az + t0 * dz, t: t0 },
    { x: ax + t1 * dx, z: az + t1 * dz, t: t1 },
  ];
}

/** Clips a world polyline against playable bounds, splitting if it exits and re-enters */
function clipPolylineToBounds(ptsWorld, bounds) {
  const pieces = [];
  let current = [];
  for (let i = 0; i < ptsWorld.length - 1; i++) {
    const a = ptsWorld[i];
    const b = ptsWorld[i + 1];
    const clipped = clipSegmentToBounds(a.x, a.z, b.x, b.z, bounds);
    if (!clipped) {
      if (current.length >= 2) pieces.push(current);
      current = [];
      continue;
    }
    const [c0, c1] = clipped;
    if (current.length === 0) {
      current.push({ x: c0.x, z: c0.z });
    } else {
      const prev = current[current.length - 1];
      if (Math.hypot(c0.x - prev.x, c0.z - prev.z) > 0.5) {
        if (current.length >= 2) pieces.push(current);
        current = [{ x: c0.x, z: c0.z }];
      }
    }
    current.push({ x: c1.x, z: c1.z });
    if (c1.t < 1 - 1e-6) {
      if (current.length >= 2) pieces.push(current);
      current = [];
    }
  }
  if (current.length >= 2) pieces.push(current);
  return pieces;
}

function ptGeoKey(p) {
  return `${p.lat.toFixed(6)},${p.lon.toFixed(6)}`;
}

/** O(N) degree-2 endpoint stitching for contiguous OSM ways with matching highway/name/mapped-surface */
function stitchOsmWays(ways) {
  const groups = new Map();
  for (const op of ways) {
    const mappedSurface = mapOsmPathSurface(op).surface;
    const key = op.name
      ? `${op.highway}|${op.name}|${mappedSurface}`
      : `${op.highway}||${mappedSurface}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(op);
  }

  const stitched = [];
  for (const [, groupWays] of groups) {
    const epMap = new Map();
    for (let i = 0; i < groupWays.length; i++) {
      const pts = groupWays[i].points;
      const a = ptGeoKey(pts[0]);
      const b = ptGeoKey(pts[pts.length - 1]);
      if (!epMap.has(a)) epMap.set(a, []);
      epMap.get(a).push(i);
      if (!epMap.has(b)) epMap.set(b, []);
      epMap.get(b).push(i);
    }

    const used = new Array(groupWays.length).fill(false);
    for (let i = 0; i < groupWays.length; i++) {
      if (used[i]) continue;
      used[i] = true;
      let pts = [...groupWays[i].points];

      while (true) {
        const endK = ptGeoKey(pts[pts.length - 1]);
        if (endK === ptGeoKey(pts[0])) break;
        const adj = epMap.get(endK);
        if (!adj || adj.length !== 2) break;
        const nextIdx = adj.find((idx) => !used[idx]);
        if (nextIdx === undefined) break;
        used[nextIdx] = true;
        const np = groupWays[nextIdx].points;
        if (ptGeoKey(np[0]) === endK) {
          pts.push(...np.slice(1));
        } else {
          pts.push(...np.slice(0, -1).reverse());
        }
      }

      while (true) {
        const startK = ptGeoKey(pts[0]);
        if (startK === ptGeoKey(pts[pts.length - 1])) break;
        const adj = epMap.get(startK);
        if (!adj || adj.length !== 2) break;
        const prevIdx = adj.find((idx) => !used[idx]);
        if (prevIdx === undefined) break;
        used[prevIdx] = true;
        const pp = groupWays[prevIdx].points;
        if (ptGeoKey(pp[pp.length - 1]) === startK) {
          pts = [...pp.slice(0, -1), ...pts];
        } else {
          pts = [...pp.slice(1).reverse(), ...pts];
        }
      }

      stitched.push({ op: groupWays[i], points: pts });
    }
  }
  return stitched;
}

function taggedPathSurface(path) {
  const name = normName(path.name);
  const surface = (path.surface ?? '').split(';')[0];
  if (name === 'ridge walk') return 'ridge_paver';
  if (name === 'snake path') return 'snake_slate';
  if (surface === 'wood') return 'boardwalk';
  if (surface === 'brick' || surface === 'paving_stones:brick') return 'red_paver';
  if (['cobblestone', 'sett', 'unhewn_cobblestone'].includes(surface)) return 'cobble';
  if (surface === 'paving_stones') return 'ridge_paver';
  if (surface.startsWith('concrete')) return 'concrete';
  if (surface === 'asphalt') return 'asphalt';
  if (['compacted', 'fine_gravel', 'gravel', 'pebblestone'].includes(surface)) return 'gravel';
  if (['dirt', 'earth', 'ground', 'unpaved', 'grass'].includes(surface)) return 'earth';
}

function mapOsmPathSurface(osmPath) {
  if (osmPath.railway === 'light_rail') {
    return { surface: 'trolley_track', widthMeters: 8, hasMedian: false, tier: 4, bucket: 'transit' };
  }
  if (osmPath.manMade === 'pier') {
    return { surface: 'boardwalk', widthMeters: 8, hasMedian: false, tier: 3, bucket: 'walk' };
  }
  const hw = osmPath.highway;
  const lanes = Number.isFinite(osmPath.lanes) && osmPath.lanes > 0 ? osmPath.lanes : null;

  if (hw === 'primary' || hw === 'primary_link') {
    const w = lanes ? Math.max(8.5, Math.min(13.5, Math.round(lanes * 3.1))) : hw === 'primary' ? 12 : 9.5;
    return { surface: taggedPathSurface(osmPath) ?? 'asphalt', widthMeters: w, hasMedian: false, tier: 4, bucket: 'road' };
  }
  if (hw === 'secondary' || hw === 'secondary_link') {
    const w = lanes ? Math.max(7.5, Math.min(12, Math.round(lanes * 3.1))) : hw === 'secondary' ? 11 : 8.5;
    return { surface: taggedPathSurface(osmPath) ?? 'asphalt', widthMeters: w, hasMedian: false, tier: 4, bucket: 'road' };
  }
  if (hw === 'tertiary') {
    const w = lanes ? Math.max(7, Math.min(11, Math.round(lanes * 3.1))) : 9.5;
    return { surface: taggedPathSurface(osmPath) ?? 'asphalt', widthMeters: w, hasMedian: false, tier: 3, bucket: 'road' };
  }
  if (hw === 'unclassified' || hw === 'residential') {
    return { surface: taggedPathSurface(osmPath) ?? 'asphalt', widthMeters: 8.5, hasMedian: false, tier: 2, bucket: 'road' };
  }
  if (hw === 'living_street') {
    return { surface: taggedPathSurface(osmPath) ?? 'asphalt', widthMeters: 6.5, hasMedian: false, tier: 2, bucket: 'road' };
  }
  const widthMeters = hw === 'pedestrian' ? 6 : hw === 'cycleway' ? 3.6 : 3.2;
  const bucket = hw === 'pedestrian' ? 'pedestrian' : hw === 'cycleway' ? 'cycleway' : 'footway';
  const tagged = taggedPathSurface(osmPath);
  return { surface: tagged === 'asphalt' ? 'asphalt_walk' : tagged ?? 'concrete',
    widthMeters: osmPath.widthMeters > 0 ? osmPath.widthMeters : widthMeters, hasMedian: false, tier: hw === 'pedestrian' ? 3 : hw === 'cycleway' ? 2 : 1, bucket };

}

function closestSegmentInfo(px, pz, ptsWorld) {
  let minDist = Infinity;
  let dirX = 1;
  let dirZ = 0;
  for (let i = 0; i < ptsWorld.length - 1; i++) {
    const a = ptsWorld[i];
    const b = ptsWorld[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lenSq = dx * dx + dz * dz;
    let d;
    if (lenSq < 1e-6) {
      d = Math.hypot(px - a.x, pz - a.z);
    } else {
      const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / lenSq));
      d = Math.hypot(px - (a.x + t * dx), pz - (a.z + t * dz));
    }
    if (d < minDist) {
      minDist = d;
      const len = Math.sqrt(lenSq) || 1;
      dirX = dx / len;
      dirZ = dz / len;
    }
  }
  return { minDist, dirX, dirZ };
}

/**
 * Splits and trims an OSM world polyline so segments directly overlapping curated signature
 * walkways or curated roads are removed (avoiding Z-fighting), while preserving non-overlapping extensions.
 */
function trimPathAgainstCurated(ptsWorld, op, mapped, curatedMeta) {
  const opNorm = normName(op.name);
  const subSegs = [];
  for (let i = 0; i < ptsWorld.length - 1; i++) {
    const a = ptsWorld[i];
    const b = ptsWorld[i + 1];
    const segLen = Math.hypot(b.x - a.x, b.z - a.z);
    if (segLen < 0.25) continue;
    const steps = Math.max(1, Math.ceil(segLen / 10));
    for (let s = 0; s < steps; s++) {
      const t0 = s / steps;
      const t1 = (s + 1) / steps;
      subSegs.push({
        a: { x: a.x + (b.x - a.x) * t0, z: a.z + (b.z - a.z) * t0 },
        b: { x: a.x + (b.x - a.x) * t1, z: a.z + (b.z - a.z) * t1 },
      });
    }
  }

  const keptPieces = [];
  let current = [];

  for (const seg of subSegs) {
    const mx = (seg.a.x + seg.b.x) * 0.5;
    const mz = (seg.a.z + seg.b.z) * 0.5;
    const dx = seg.b.x - seg.a.x;
    const dz = seg.b.z - seg.a.z;
    const segLen = Math.hypot(dx, dz) || 1;
    const ux = dx / segLen;
    const uz = dz / segLen;

    let overlapsCurated = false;
    for (const cp of curatedMeta) {
      if (cp.isElevated) continue; // Ground roads/paths pass beneath elevated trolley viaduct
      const { minDist, dirX, dirZ } = closestSegmentInfo(mx, mz, cp.ptsWorld);
      const parallel = Math.abs(ux * dirX + uz * dirZ) > 0.68;
      const sameName = Boolean(opNorm && cp.normName && opNorm === cp.normName);

      if (cp.isSignature) {
        if (sameName && minDist < Math.max(26, cp.widthMeters * 1.8)) {
          overlapsCurated = true;
          break;
        }
        if (mapped.bucket !== 'road' && minDist < Math.max(9.5, cp.widthMeters * 0.65 + 3.5) && parallel) {
          overlapsCurated = true;
          break;
        }
      } else if (cp.isRoad) {
        if (sameName && minDist < Math.max(26, cp.widthMeters * 1.8)) {
          overlapsCurated = true;
          break;
        }
        if (mapped.bucket === 'road' && minDist < Math.max(11, cp.widthMeters * 0.65 + 3.5) && parallel) {
          overlapsCurated = true;
          break;
        }
        if (mapped.bucket !== 'road' && minDist < cp.widthMeters * 0.48 && parallel) {
          overlapsCurated = true;
          break;
        }
      }
    }

    if (overlapsCurated) {
      if (current.length >= 2) keptPieces.push(current);
      current = [];
    } else {
      if (current.length === 0) current.push(seg.a);
      current.push(seg.b);
    }
  }

  if (current.length >= 2) keptPieces.push(current);
  return keptPieces;
}

function generatePaths(osm, cfg, curatedPaths) {
  const pCfg = cfg.paths;
  const includeTypes = new Set(pCfg.includeHighwayTypes || []);
  // Preserve mapped sidewalk stubs, crosswalks and courtyard links across the
  // NAIP-reviewed north corridor. These are often shorter than the regional cut-off.
  const inNorthCorridor = (x, z) => x >= -580 && x <= -120 && z >= -880 && z <= 183;
  const minLen = pCfg.minPathLengthMeters ?? 25;
  const maxPaths = pCfg.maxOsmPaths ?? 420;
  const prioritizeCore = pCfg.prioritizeCoreCampus ?? true;
  const coreBounds = cfg.buildings?.campusCoreBounds || null;
  const tol = pCfg.simplifyToleranceMeters ?? 2.5;
  const bounds = { minX: -1880, maxX: 1280, minZ: -1050, maxZ: 1850 };

  const signatureIds = new Set([
    'library_walk',
    'ridge_walk',
    'warren_mall',
    'snake_path',
    'scripps_boardwalk',
  ]);
  const curatedMeta = curatedPaths.map((p) => ({
    id: p.id,
    normName: normName(p.name),
    widthMeters: p.widthMeters,
    isRoad: p.surface === 'asphalt',
    isSignature: signatureIds.has(p.id),
    isElevated: Boolean(p.isElevatedTrack),
    ptsWorld: p.points.map((pt) => geoToWorld(pt)),
  }));
  const curatedGroundPathsWorld = curatedMeta.filter((c) => !c.isElevated).map((c) => c.ptsWorld);

  const eligibleWays = [];
  for (const op of osm.paths) {
    if (op.railway || op.manMade) continue; // Trolley & Scripps Pier are curated
    if (!op.highway || !includeTypes.has(op.highway)) continue;
    if (pCfg.excludeServiceDriveways && op.highway === 'service') continue;
    if (!op.points || op.points.length < 2) continue;

    // Closed highway=pedestrian ways in OSM are plaza area polygons, not linear paths
    if (op.highway === 'pedestrian' && op.points.length >= 3) {
      const p0 = op.points[0];
      const pN = op.points[op.points.length - 1];
      const endDist = Math.hypot(
        (pN.lat - p0.lat) * METERS_PER_DEG_LAT,
        (pN.lon - p0.lon) * METERS_PER_DEG_LON
      );
      if (endDist < 1.0) continue;
    }

    eligibleWays.push(op);
  }

  const detailedWays = new Set(eligibleWays.filter((way) =>
    !way.bridge && !(way.layer > 0) &&
    ['footway', 'path', 'pedestrian', 'cycleway'].includes(way.highway) &&
    way.points.some((point) => {
      const { x, z } = geoToWorld(point);
      return inNorthCorridor(x, z);
    })));
  // Stitch exterior ways only. Keep each local way with its source ID and
  // attributes so crossings and surfaces survive shared-node joins.
  const stitchedWays = [
    ...stitchOsmWays(eligibleWays.filter((way) => !detailedWays.has(way))),
    ...[...detailedWays].map((op) => ({ op, points: op.points })),
  ];

  // Mapped footways often continue through building footprints (arcades,
  // lobbies, service corridors). Split those pieces so ribbons never run
  // through walls; the path stops at the facade where the entrance node sits.
  const wallFootprints = (osm.buildings || [])
    .filter((b) => b.polygon && b.polygon.length >= 3 &&
      !['roof', 'parking', 'terrace', 'grandstand', 'construction'].includes(b.buildingType))
    .map((b) => {
      const poly = b.polygon.map((g) => geoToWorld(g));
      return {
        poly,
        minX: Math.min(...poly.map((p) => p.x)), maxX: Math.max(...poly.map((p) => p.x)),
        minZ: Math.min(...poly.map((p) => p.z)), maxZ: Math.max(...poly.map((p) => p.z)),
      };
    })
    .filter((b) => b.maxX > -620 && b.minX < -100 && b.maxZ > -900 && b.minZ < 200);
  const insideBuildingWall = (x, z) => wallFootprints.some((b) => {
    if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) return false;
    if (!pointInPolygon2D(x, z, b.poly)) return false;
    for (let i = 0, j = b.poly.length - 1; i < b.poly.length; j = i++) {
      const a = b.poly[j];
      const c = b.poly[i];
      const dx = c.x - a.x;
      const dz = c.z - a.z;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(x - a.x - dx * t, z - a.z - dz * t) < 0.7) return false;
    }
    return true;
  });
  /** Nearest wall point over all footprints within `reach`, or null. */
  function nearestWall(x, z, reach) {
    let best = null;
    for (const f of wallFootprints) {
      if (x < f.minX - reach || x > f.maxX + reach || z < f.minZ - reach || z > f.maxZ + reach) continue;
      for (let i = 0, j = f.poly.length - 1; i < f.poly.length; j = i++) {
        const a = f.poly[j];
        const c = f.poly[i];
        const dx = c.x - a.x;
        const dz = c.z - a.z;
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
        const px = a.x + dx * t;
        const pz = a.z + dz * t;
        const d = Math.hypot(x - px, z - pz);
        if (!best || d < best.d) best = { d, px, pz, inside: pointInPolygon2D(x, z, f.poly) };
      }
    }
    return best && best.d <= reach ? best : null;
  }
  function splitOutsideBuildings(piece, halfWidth) {
    const samples = [piece[0]];
    for (let i = 1; i < piece.length; i++) {
      const a = piece[i - 1];
      const b = piece[i];
      const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 1.0));
      for (let k = 1; k <= n; k++) samples.push({ x: a.x + (b.x - a.x) * k / n, z: a.z + (b.z - a.z) * k / n });
    }
    const runs = [];
    let run = [];
    for (const p of samples) {
      if (insideBuildingWall(p.x, p.z)) {
        if (run.length >= 2) runs.push(run);
        run = [];
      } else run.push(p);
    }
    if (run.length >= 2) runs.push(run);
    // Slide ribbons that hug a facade out so their edge clears the wall.
    // Displacement fades to zero at open ends so entrance stubs still reach the door.
    const clear = Math.min(halfWidth, 1.15) + 0.5;
    return runs.map((r) => {
      let cur = r.map((p) => ({ ...p }));
      for (let iter = 0; iter < 2; iter++) {
        cur = cur.map((p, i) => {
          const wall = nearestWall(p.x, p.z, clear);
          if (!wall) return p;
          const endFade = Math.min(1, Math.min(i, cur.length - 1 - i) / 4);
          let nx = p.x - wall.px;
          let nz = p.z - wall.pz;
          const len = Math.hypot(nx, nz);
          if (len < 1e-6) return p;
          nx /= len;
          nz /= len;
          const push = Math.min(1.6, wall.inside ? clear + wall.d : clear - wall.d) * endFade;
          const dir = wall.inside ? -1 : 1;
          return { x: p.x + dir * nx * push, z: p.z + dir * nz * push };
        });
      }
      // Light smoothing removes saw-teeth from per-sample pushes.
      return cur.map((p, i) => i === 0 || i === cur.length - 1 ? p : {
        x: (cur[i - 1].x + 2 * p.x + cur[i + 1].x) / 4,
        z: (cur[i - 1].z + 2 * p.z + cur[i + 1].z) / 4,
      });
    });
  }

  const candidates = [];
  for (const item of stitchedWays) {
    const { op, points } = item;
    const detailed = detailedWays.has(op);
    const mapped = mapOsmPathSurface(op);
    if (detailed && !op.widthMeters && (op.highway === 'footway' || op.highway === 'path')) {
      mapped.widthMeters = op.crossing ? 3.1 : op.highway === 'footway' ? 1.9 : 1.55;
    }
    const rawWorld = points.map((g) => geoToWorld(g));
    const clippedPieces = clipPolylineToBounds(rawWorld, bounds);

    for (const clipped of clippedPieces) {
      const trimmedRaw = op.crossing ? [clipped] : trimPathAgainstCurated(clipped, op, mapped, curatedMeta);
      const trimmedPieces = mapped.bucket !== 'road' && !op.bridge && !(op.layer > 0) &&
        clipped.some((p) => inNorthCorridor(p.x, p.z))
        ? trimmedRaw.flatMap((piece) => splitOutsideBuildings(piece, mapped.widthMeters / 2)) : trimmedRaw;
      for (const piece of trimmedPieces) {
        // Remove duplicate adjacent vertices before RDP
        const deduped = [piece[0]];
        for (let i = 1; i < piece.length; i++) {
          const prev = deduped[deduped.length - 1];
          if (Math.hypot(piece[i].x - prev.x, piece[i].z - prev.z) >= 0.25) {
            deduped.push(piece[i]);
          }
        }
        if (deduped.length < 2) continue;

        const wrapped = deduped.map((w) => ({ geo: worldToGeo(w.x, w.z), w }));
        const simplified = rdpSimplifyWorld(wrapped, detailed ? 0.35 : tol);
        if (simplified.length < 2) continue;

        let lengthMeters = 0;
        for (let i = 0; i < simplified.length - 1; i++) {
          lengthMeters += Math.hypot(
            simplified[i + 1].w.x - simplified[i].w.x,
            simplified[i + 1].w.z - simplified[i].w.z
          );
        }
        if (lengthMeters < (detailed ? 1.4 : minLen)) continue;

        const simplifiedWorld = simplified.map((p) => p.w);
        // Final overlap guard against curated ground routes
        if (!detailed && isPathNearCurated(simplifiedWorld, curatedGroundPathsWorld, 0.55, 9.5)) {
          continue;
        }

        const mid = simplifiedWorld[Math.floor(simplifiedWorld.length / 2)];
        // Prioritize core UCSD campus (Main/SIO/East Campus) over distant off-campus UTC/La Jolla streets
        const inCampusCore = isInCampusCore(mid, coreBounds);
        const distCampus = Math.min(
          Math.hypot(mid.x, mid.z),
          Math.hypot(mid.x + 1450, mid.z - 1450)
        );

        const score =
          (prioritizeCore && inCampusCore ? 24 : 0) +
          (op.name ? 10 : 0) +
          mapped.tier * 3 +
          Math.min(18, lengthMeters / 45) -
          Math.min(12, distCampus / 220);

        candidates.push({
          op,
          detailed,
          points: simplified.map((p) => p.geo),
          lengthMeters,
          mapped,
          score,
        });
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score || b.lengthMeters - a.lengthMeters);

  // Balanced selection across roads, pedestrian plazas/spines, cycleways, and campus trails/footways
  const bucketCaps = {
    road: Math.round(maxPaths * 0.48),       // ~125 major & campus roads
    pedestrian: Math.round(maxPaths * 0.22), // ~57 pedestrian plazas & spines
    cycleway: Math.round(maxPaths * 0.12),   // ~31 bike paths
    footway: Math.round(maxPaths * 0.18),    // ~47 campus trails & major footways
  };
  const bucketCounts = { road: 0, pedestrian: 0, cycleway: 0, footway: 0 };
  const picked = [];
  const pickedSet = new Set();

  for (let i = 0; i < candidates.length && picked.length < maxPaths; i++) {
    const c = candidates[i];
    const b = c.mapped.bucket;
    if (bucketCounts[b] < (bucketCaps[b] ?? 0)) {
      bucketCounts[b]++;
      picked.push(c);
      pickedSet.add(i);
    }
  }

  // Fill any remaining budget up to maxPaths with highest-scoring remaining candidates
  for (let i = 0; i < candidates.length && picked.length < maxPaths; i++) {
    if (pickedSet.has(i)) continue;
    picked.push(candidates[i]);
  }

  for (let i = 0; i < candidates.length; i++) {
    if (candidates[i].detailed && !pickedSet.has(i) && !picked.includes(candidates[i])) picked.push(candidates[i]);
  }

  const out = [];
  const usedIds = new Set();
  for (const cand of picked) {
    const osmNumId = String(cand.op.osmId || '').replace(/[^\d]/g, '') || String(out.length);
    const slug = cand.op.name ? slugify(cand.op.name) : cand.op.highway;
    let id = `osm_${slug}_${osmNumId}`;
    if (usedIds.has(id)) id = `${id}_${out.length}`;
    usedIds.add(id);

    out.push({
      id,
      name: cand.op.name || `Campus ${cand.op.highway}`,
      surface: cand.mapped.surface,
      widthMeters: cand.mapped.widthMeters,
      ...(cand.mapped.hasMedian ? { hasMedian: true } : {}),
      ...(cand.op.crossing ? { crossing: cand.op.crossing } : {}),
      points: cand.points,
    });
  }

  for (const way of osm.paths) {
    if (way.highway !== 'steps' || way.points.length < 2 ||
        !way.points.every((point) => {
          const { x, z } = geoToWorld(point);
          return x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ;
        })) continue;
    out.push({
      id: 'osm_steps_' + way.osmId.split('/').at(-1),
      name: way.name ?? 'Campus stairs',
      surface: taggedPathSurface(way) ?? 'concrete',
      widthMeters: way.widthMeters > 0 ? way.widthMeters : 2.2,
      stairs: true,
      ...(way.stepCount > 0 ? { stepCount: way.stepCount } : {}),
      points: way.points,
    });
  }

  // Heal junctions: nudging ribbons off facades and trimming against curated
  // routes leaves free ends a few meters from the path they used to meet.
  // Snap such ends onto the nearest neighbouring centerline so the network
  // stays continuous (ends beside a doorway are left alone).
  const targets = [
    ...out.map((path) => ({ id: path.id, half: path.widthMeters / 2, pts: path.points.map((g) => geoToWorld(g)) })),
    ...curatedMeta.filter((c) => !c.isElevated).map((c) => ({ id: c.id, half: c.widthMeters / 2, pts: c.ptsWorld })),
  ];
  for (const path of out) {
    if (path.surface === 'trolley_track' || path.stairs) continue;
    for (const end of [0, path.points.length - 1]) {
      const ep = geoToWorld(path.points[end]);
      if (!inNorthCorridor(ep.x, ep.z)) continue;
      if (wallFootprints.length && nearestWall(ep.x, ep.z, 1.6)) continue;
      let best = null;
      for (const t of targets) {
        if (t.id === path.id) continue;
        for (let i = 0; i + 1 < t.pts.length; i++) {
          const a = t.pts[i];
          const b = t.pts[i + 1];
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const f = Math.max(0, Math.min(1, ((ep.x - a.x) * dx + (ep.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
          const px = a.x + dx * f;
          const pz = a.z + dz * f;
          const d = Math.hypot(ep.x - px, ep.z - pz);
          const gap = d - t.half;
          if (!best || gap < best.gap) best = { gap, d, px, pz, half: t.half };
        }
      }
      if (!best || best.gap <= 0.3 || best.gap > 8) continue;
      // Land on the edge of a wide road, or on the centerline of a walk.
      const reach = best.half > 3 ? Math.max(0, best.half - 0.8) : 0;
      const k = best.d > 0 ? reach / best.d : 0;
      const sx = best.px + (ep.x - best.px) * k;
      const sz = best.pz + (ep.z - best.pz) * k;
      let clear = true;
      const n = Math.max(1, Math.ceil(Math.hypot(sx - ep.x, sz - ep.z)));
      for (let i = 1; i < n && clear; i++) {
        clear = !insideBuildingWall(ep.x + (sx - ep.x) * i / n, ep.z + (sz - ep.z) * i / n);
      }
      if (clear) path.points[end] = worldToGeo(sx, sz);
    }
  }
  return out;
}

function formatHexFields(jsonStr) {
  return jsonStr
    .replace(/"(primaryColor|accentColor|glassColor|roofColor)": (\d+)/g, (_, key, num) => {
      return `"${key}": 0x${Number(num).toString(16)}`;
    });
}

async function main() {
  const osm = JSON.parse(fs.readFileSync(OSM_PATH, 'utf8'));
  const cfg = JSON.parse(fs.readFileSync(BUILD_CONFIG_PATH, 'utf8'));
  const styleRules = JSON.parse(fs.readFileSync(STYLE_RULES_PATH, 'utf8'));

  const { BUILDINGS: curatedBuildings, DISTRICTS: districts, PATHS: curatedPaths, sampleElevation } =
    await loadCuratedCampusData();

  const pathsOnly = process.argv.includes('--paths-only');
  const osmBuildings = pathsOnly ? [] : generateBuildings(
    osm,
    cfg,
    styleRules,
    curatedBuildings,
    districts,
    sampleElevation
  );
  const osmPaths = generatePaths(osm, cfg, curatedPaths);

  const buildingsHeader = `// AUTO-GENERATED by scripts/generate_osm_world.mjs — DO NOT EDIT MANUALLY
// Source: data/raw/osm_ucsd.json (OpenStreetMap ODbL)
import type { BuildingSpec } from '../types/world';

export const OSM_BUILDINGS: BuildingSpec[] = `;

  const buildingsSrc = `${buildingsHeader}${formatHexFields(JSON.stringify(osmBuildings, null, 2))};\n`;
  if (!pathsOnly) fs.writeFileSync(OUT_BUILDINGS_PATH, buildingsSrc, 'utf8');

  // Emit in typed chunks: one 1000+ element literal makes tsc report TS2590.
  const CHUNK = 120;
  const chunks = [];
  for (let i = 0; i < osmPaths.length; i += CHUNK) chunks.push(osmPaths.slice(i, i + CHUNK));
  const pathsSrc = `// AUTO-GENERATED by scripts/generate_osm_world.mjs — DO NOT EDIT MANUALLY
// Source: data/raw/osm_ucsd.json (OpenStreetMap ODbL)
import type { PathSpec } from '../types/world';

${chunks.map((c, i) => `const OSM_PATHS_${i}: PathSpec[] = ${JSON.stringify(c, null, 2)};\n`).join('\n')}
export const OSM_PATHS: PathSpec[] = [
${chunks.map((_, i) => `  ...OSM_PATHS_${i},`).join('\n')}
];
`;
  fs.writeFileSync(OUT_PATHS_PATH, pathsSrc, 'utf8');

  const namedCount = osmBuildings.filter((b) => !b.name.startsWith('OSM Building')).length;
  if (!pathsOnly) console.log(
    `Generated ${osmBuildings.length} OSM buildings (${namedCount} named) -> ${path.relative(process.cwd(), OUT_BUILDINGS_PATH)}`
  );
  console.log(
    `Generated ${osmPaths.length} OSM paths -> ${path.relative(process.cwd(), OUT_PATHS_PATH)}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
