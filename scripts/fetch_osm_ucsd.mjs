#!/usr/bin/env node
/**
 * Downloads real OpenStreetMap data for the UC San Diego campus + Scripps Institution of Oceanography
 * via tiled OSM API v0.6 requests (with Overpass fallback) and parses buildings, roads, walkways,
 * trolley tracks, green spaces, and trees into data/raw/osm_ucsd.json.
 */

import fs from 'node:fs';
import path from 'node:path';

const BBOX = {
  minLat: 32.8645,
  maxLat: 32.8915,
  minLon: -117.2585,
  maxLon: -117.2245,
};

const ROWS = 5;
const COLS = 5;
const OUT_PATH = path.resolve('data/raw/osm_ucsd.json');

function decodeXmlEntities(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function parseAttrs(attrText) {
  const attrs = {};
  const re = /(\w+)="([^"]*)"/g;
  let m;
  while ((m = re.exec(attrText)) !== null) {
    attrs[m[1]] = decodeXmlEntities(m[2]);
  }
  return attrs;
}

function parseOsmXml(xml, nodes, ways, relations) {
  // Parse nodes (self-closing or with tags)
  const nodeRe = /<node\s+([^>]*?)(?:\/>|>([\s\S]*?)<\/node>)/g;
  let m;
  while ((m = nodeRe.exec(xml)) !== null) {
    const attrs = parseAttrs(m[1]);
    const id = attrs.id;
    if (!id) continue;
    const tags = {};
    if (m[2]) {
      const tagRe = /<tag\s+([^>]*?)\/>/g;
      let tm;
      while ((tm = tagRe.exec(m[2])) !== null) {
        const ta = parseAttrs(tm[1]);
        if (ta.k) tags[ta.k] = ta.v ?? '';
      }
    }
    nodes.set(id, {
      id: Number(id),
      lat: Number(attrs.lat),
      lon: Number(attrs.lon),
      ...(Object.keys(tags).length > 0 ? { tags } : {}),
    });
  }

  // Parse ways
  const wayRe = /<way\s+([^>]*?)>([\s\S]*?)<\/way>/g;
  while ((m = wayRe.exec(xml)) !== null) {
    const attrs = parseAttrs(m[1]);
    const id = attrs.id;
    if (!id) continue;
    const nds = [];
    const tags = {};
    const body = m[2];
    const ndRe = /<nd\s+ref="(\d+)"\s*\/>/g;
    let nm;
    while ((nm = ndRe.exec(body)) !== null) {
      nds.push(nm[1]);
    }
    const tagRe = /<tag\s+([^>]*?)\/>/g;
    let tm;
    while ((tm = tagRe.exec(body)) !== null) {
      const ta = parseAttrs(tm[1]);
      if (ta.k) tags[ta.k] = ta.v ?? '';
    }
    ways.set(id, { id: Number(id), nds, tags });
  }

  // Parse relations (for multipolygon buildings)
  const relRe = /<relation\s+([^>]*?)>([\s\S]*?)<\/relation>/g;
  while ((m = relRe.exec(xml)) !== null) {
    const attrs = parseAttrs(m[1]);
    const id = attrs.id;
    if (!id) continue;
    const members = [];
    const tags = {};
    const body = m[2];
    const memRe = /<member\s+([^>]*?)\/>/g;
    let mm;
    while ((mm = memRe.exec(body)) !== null) {
      const ma = parseAttrs(mm[1]);
      members.push({ type: ma.type, ref: ma.ref, role: ma.role || '' });
    }
    const tagRe = /<tag\s+([^>]*?)\/>/g;
    let tm;
    while ((tm = tagRe.exec(body)) !== null) {
      const ta = parseAttrs(tm[1]);
      if (ta.k) tags[ta.k] = ta.v ?? '';
    }
    relations.set(id, { id: Number(id), members, tags });
  }
}

async function fetchTile(minLon, minLat, maxLon, maxLat, attempt = 1) {
  const url = `https://api.openstreetmap.org/api/0.6/map?bbox=${minLon.toFixed(6)},${minLat.toFixed(6)},${maxLon.toFixed(6)},${maxLat.toFixed(6)}`;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'ucsd-simulator/1.0 (educational 3D campus map)' },
      signal: AbortSignal.timeout(25000),
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} ${res.statusText}`);
    }
    return await res.text();
  } catch (err) {
    if (attempt < 3) {
      await new Promise((r) => setTimeout(r, 1200 * attempt));
      return fetchTile(minLon, minLat, maxLon, maxLat, attempt + 1);
    }
    throw err;
  }
}

function resolveWayCoords(way, nodes) {
  const coords = [];
  for (const nid of way.nds) {
    const n = nodes.get(nid);
    if (n) coords.push({ lat: n.lat, lon: n.lon });
  }
  return coords;
}

function polygonAreaMetersApprox(coords) {
  if (coords.length < 3) return 0;
  const lat0 = coords[0].lat;
  const mLat = 110900;
  const mLon = 93480;
  let area = 0;
  for (let i = 0; i < coords.length; i++) {
    const a = coords[i];
    const b = coords[(i + 1) % coords.length];
    const ax = a.lon * mLon;
    const ay = (a.lat - lat0) * mLat;
    const bx = b.lon * mLon;
    const by = (b.lat - lat0) * mLat;
    area += ax * by - bx * ay;
  }
  return Math.abs(area) * 0.5;
}

function parseHeightMeters(tags) {
  if (tags.height) {
    const h = parseFloat(String(tags.height).replace(/[^\d.]/g, ''));
    if (Number.isFinite(h) && h > 1.5 && h < 200) return h;
  }
  if (tags['building:levels']) {
    const lv = parseFloat(String(tags['building:levels']));
    if (Number.isFinite(lv) && lv > 0 && lv < 60) return lv * 3.8;
  }
  return null;
}

async function main() {
  const nodes = new Map();
  const ways = new Map();
  const relations = new Map();

  const dLat = (BBOX.maxLat - BBOX.minLat) / ROWS;
  const dLon = (BBOX.maxLon - BBOX.minLon) / COLS;

  let tileIdx = 0;
  const totalTiles = ROWS * COLS;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      tileIdx++;
      const minLat = BBOX.minLat + r * dLat;
      const maxLat = BBOX.minLat + (r + 1) * dLat;
      const minLon = BBOX.minLon + c * dLon;
      const maxLon = BBOX.minLon + (c + 1) * dLon;
      process.stdout.write(`Fetching OSM tile ${tileIdx}/${totalTiles}...\r`);
      const xml = await fetchTile(minLon, minLat, maxLon, maxLat);
      parseOsmXml(xml, nodes, ways, relations);
      await new Promise((res) => setTimeout(res, 150));
    }
  }
  console.log(`\nParsed ${nodes.size} nodes, ${ways.size} ways, ${relations.size} relations.`);

  const buildings = [];
  const seenBuildingIds = new Set();

  // Extract way buildings
  for (const way of ways.values()) {
    const t = way.tags;
    if (!t.building || t.building === 'no') continue;
    const coords = resolveWayCoords(way, nodes);
    if (coords.length < 3) continue;
    // Remove duplicate closing point if present
    const ring =
      coords.length > 3 &&
      Math.abs(coords[0].lat - coords[coords.length - 1].lat) < 1e-7 &&
      Math.abs(coords[0].lon - coords[coords.length - 1].lon) < 1e-7
        ? coords.slice(0, -1)
        : coords;
    const areaSqM = polygonAreaMetersApprox(ring);
    if (areaSqM < 18) continue; // Skip tiny sheds/kiosks < 18 m^2

    seenBuildingIds.add(`way/${way.id}`);
    buildings.push({
      osmId: `way/${way.id}`,
      name: t.name || t['addr:housename'] || t.short_name || null,
      shortName: t.short_name || t.ref || null,
      buildingType: t.building,
      amenity: t.amenity || null,
      levels: t['building:levels'] ? Number(t['building:levels']) : null,
      heightMeters: parseHeightMeters(t),
      areaSqM: Math.round(areaSqM),
      polygon: ring,
      tags: {
        ...(t['building:material'] ? { material: t['building:material'] } : {}),
        ...(t['building:colour'] ? { colour: t['building:colour'] } : {}),
        ...(t.operator ? { operator: t.operator } : {}),
        ...(t['addr:street'] ? { street: t['addr:street'] } : {}),
      },
    });
  }

  // Extract multipolygon relation buildings (outer rings)
  for (const rel of relations.values()) {
    const t = rel.tags;
    if (!t.building || t.building === 'no') continue;
    const outerWays = rel.members.filter((m) => m.type === 'way' && m.role === 'outer');
    if (outerWays.length === 0) continue;

    // Stitch outer way segments if needed
    const chains = outerWays
      .map((m) => ways.get(m.ref))
      .filter(Boolean)
      .map((w) => [...w.nds]);
    if (chains.length === 0) continue;

    const stitched = [...chains.shift()];
    let guard = 0;
    while (chains.length > 0 && guard < 100) {
      guard++;
      const tail = stitched[stitched.length - 1];
      const head = stitched[0];
      let found = false;
      for (let i = 0; i < chains.length; i++) {
        const ch = chains[i];
        if (ch[0] === tail) {
          stitched.push(...ch.slice(1));
          chains.splice(i, 1);
          found = true;
          break;
        } else if (ch[ch.length - 1] === tail) {
          stitched.push(...ch.slice(0, -1).reverse());
          chains.splice(i, 1);
          found = true;
          break;
        } else if (ch[ch.length - 1] === head) {
          stitched.unshift(...ch.slice(0, -1));
          chains.splice(i, 1);
          found = true;
          break;
        }
      }
      if (!found) break;
    }

    const ring = stitched
      .map((nid) => nodes.get(nid))
      .filter(Boolean)
      .map((n) => ({ lat: n.lat, lon: n.lon }));
    if (ring.length < 3) continue;
    if (
      ring.length > 3 &&
      Math.abs(ring[0].lat - ring[ring.length - 1].lat) < 1e-7 &&
      Math.abs(ring[0].lon - ring[ring.length - 1].lon) < 1e-7
    ) {
      ring.pop();
    }
    const areaSqM = polygonAreaMetersApprox(ring);
    if (areaSqM < 18) continue;

    seenBuildingIds.add(`relation/${rel.id}`);
    buildings.push({
      osmId: `relation/${rel.id}`,
      name: t.name || t['addr:housename'] || t.short_name || null,
      shortName: t.short_name || t.ref || null,
      buildingType: t.building,
      amenity: t.amenity || null,
      levels: t['building:levels'] ? Number(t['building:levels']) : null,
      heightMeters: parseHeightMeters(t),
      areaSqM: Math.round(areaSqM),
      polygon: ring,
      tags: {
        ...(t['building:material'] ? { material: t['building:material'] } : {}),
        ...(t['building:colour'] ? { colour: t['building:colour'] } : {}),
        ...(t.operator ? { operator: t.operator } : {}),
      },
    });
  }

  // Extract paths: roads, pedestrian walkways, cycleways, light_rail, piers
  const paths = [];
  for (const way of ways.values()) {
    const t = way.tags;
    const isRail = t.railway === 'light_rail';
    const isPier = t.man_made === 'pier';
    const hw = t.highway;
    if (!hw && !isRail && !isPier) continue;
    if (hw && ['proposed', 'construction', 'bus_stop'].includes(hw)) continue;

    if (hw === 'steps' && (t.indoor === 'yes' || (t.covered === 'yes' && t.level))) continue;
    const coords = resolveWayCoords(way, nodes);
    if (coords.length < 2) continue;

    paths.push({
      osmId: `way/${way.id}`,
      name: t.name || null,
      highway: hw || null,
      railway: t.railway || null,
      manMade: t.man_made || null,
      surface: t.surface || null,
      ...(t.footway === 'crossing' ? {
        crossing: t.crossing === 'marked' || t.crossing === 'zebra' ||
          (t['crossing:markings'] && t['crossing:markings'] !== 'no') ? 'marked' : 'unmarked',
      } : {}),
      ...(hw === 'steps' ? { stepCount: /^\d+$/.test(t.step_count ?? '') ? Number(t.step_count) : null } : {}),
      ...(t.width && /^\d+(\.\d+)?( m)?$/.test(t.width) ? { widthMeters: parseFloat(t.width) } : {}),
      lanes: t.lanes ? Number(t.lanes) : null,
      bridge: t.bridge === 'yes',
      layer: t.layer ? Number(t.layer) : 0,
      points: coords,
    });
  }

  // Extract green/sports zones & coastline
  const areas = [];
  for (const way of ways.values()) {
    const t = way.tags;
    const kind =
      t.leisure === 'park' || t.leisure === 'pitch' || t.landuse === 'grass' || t.landuse === 'meadow'
        ? t.leisure || t.landuse
        : t.natural === 'wood' || t.landuse === 'forest'
          ? 'wood'
          : null;
    if (!kind) continue;
    const coords = resolveWayCoords(way, nodes);
    if (coords.length < 3) continue;
    areas.push({
      osmId: `way/${way.id}`,
      name: t.name || null,
      kind,
      sport: t.sport || null,
      polygon: coords,
    });
  }

  const treeNodes = [];
  for (const n of nodes.values()) {
    if (n.tags && n.tags.natural === 'tree') {
      treeNodes.push({
        osmId: `node/${n.id}`,
        lat: n.lat,
        lon: n.lon,
        species: n.tags.species || n.tags.genus || null,
      });
    }
  }

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  const payload = {
    source: 'OpenStreetMap API v0.6 (https://api.openstreetmap.org/api/0.6/map)',
    attribution: '© OpenStreetMap contributors (ODbL)',
    fetchedAt: new Date().toISOString(),
    bbox: BBOX,
    stats: {
      rawNodes: nodes.size,
      rawWays: ways.size,
      rawRelations: relations.size,
      buildings: buildings.length,
      namedBuildings: buildings.filter((b) => b.name).length,
      paths: paths.length,
      areas: areas.length,
      treeNodes: treeNodes.length,
    },
    buildings,
    paths,
    areas,
    treeNodes,
  };

  fs.writeFileSync(OUT_PATH, JSON.stringify(payload, null, 2));
  console.log('Saved OSM dataset:', payload.stats, '->', OUT_PATH);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
