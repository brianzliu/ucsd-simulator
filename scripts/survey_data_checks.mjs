// Compare compiled building volumes with the campus survey footprint and LiDAR height data.
// Footprints: data/raw/ucsd_footprints.geojson (campus survey).
// Heights: data/raw/lidar_building_heights.json, with the NTPLLN extrusion layer it was built
// from as a fallback for volumes that have no OpenStreetMap way (the Sixth towers).
import fs from 'node:fs';
import path from 'node:path';

// Thresholds measured on Catalyst, Kaleidoscope, Mosaic and Tapestry (see docs/building-specs.md).
export const FOOTPRINT_MIN_IOU = 0.95;
export const FOOTPRINT_MAX_OFFSET_METERS = 1.0;
export const HEIGHT_TOLERANCE_METERS = 1.0;

const ORIGIN = { lat: 32.88116, lon: -117.23765 };
const toWorld = ([lon, lat]) => [(lon - ORIGIN.lon) * 93480, -(lat - ORIGIN.lat) * 110900];
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

function outerRings(geometry) {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  return polygons.map((polygon) => polygon[0].map(toWorld));
}

const field = (feature, ending) => Object.entries(feature.properties).find(([key]) => key.endsWith(ending))?.[1];

export function loadSurveyReferences(root) {
  if (!fs.existsSync(path.join(root, 'data/raw/ucsd_footprints.geojson'))) {
    throw new Error('This building is checked against survey files that are not in the repository. Ask a maintainer to build it.');
  }
  const facilities = readJson(path.join(root, 'data/raw/ucsd_footprints.geojson')).features.map((feature) => ({
    id: field(feature, '.FacilityID'),
    name: field(feature, '.FacilityLongName'),
    rings: outerRings(feature.geometry),
  }));
  const extrusions = ['ucsd_building_extrusions.geojson', 'ucsd_building_extrusions_ntplln.geojson']
    .flatMap((file) => readJson(path.join(root, 'data/raw', file)).features.map((feature) => ({
      file, name: feature.properties.building, caan: String(feature.properties.caantext ?? ''),
      heightFeet: feature.properties.bldght, rings: outerRings(feature.geometry),
    })));
  const lidar = Object.entries(readJson(path.join(root, 'data/raw/lidar_building_heights.json')).byOsmId)
    .map(([osm, entry]) => ({ osm, ...entry }));
  return { facilities, extrusions, lidar };
}

// Row intervals covered by the union of polygons at height z (even-odd per polygon).
function rowIntervals(rings, z) {
  const spans = rings.flatMap((ring) => {
    const xs = [];
    ring.forEach(([ax, az], i) => {
      const [bx, bz] = ring[(i + 1) % ring.length];
      if ((az > z) !== (bz > z)) xs.push(ax + (bx - ax) * (z - az) / (bz - az));
    });
    xs.sort((a, b) => a - b);
    const out = [];
    for (let i = 0; i + 1 < xs.length; i += 2) out.push([xs[i], xs[i + 1]]);
    return out;
  }).sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const span of spans) {
    const last = merged.at(-1);
    if (last && span[0] <= last[1]) last[1] = Math.max(last[1], span[1]);
    else merged.push([...span]);
  }
  return merged;
}

const length = (spans) => spans.reduce((sum, [a, b]) => sum + b - a, 0);
function intersect(a, b) {
  const out = [];
  let i = 0, j = 0;
  while (i < a.length && j < b.length) {
    const lo = Math.max(a[i][0], b[j][0]), hi = Math.min(a[i][1], b[j][1]);
    if (hi > lo) out.push([lo, hi]);
    if (a[i][1] < b[j][1]) i++; else j++;
  }
  return out;
}

/** Areas of A, B, A and B, computed exactly per 5 cm row. */
export function overlap(a, b, step = 0.05) {
  const zs = [...a, ...b].flat().map(([, z]) => z);
  let areaA = 0, areaB = 0, both = 0;
  for (let z = Math.min(...zs) + step / 2; z < Math.max(...zs); z += step) {
    const ra = rowIntervals(a, z), rb = rowIntervals(b, z);
    areaA += length(ra) * step;
    areaB += length(rb) * step;
    both += length(intersect(ra, rb)) * step;
  }
  return { areaA, areaB, intersection: both, iou: both / (areaA + areaB - both || 1) };
}

function segmentDistance(x, z, [ax, az], [bx, bz]) {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}
const boundaryDistance = (x, z, rings) => Math.min(...rings.flatMap((ring) =>
  ring.map((p, i) => segmentDistance(x, z, p, ring[(i + 1) % ring.length]))));
const insideRing = (x, z, ring) => ring.reduce((hit, [ax, az], i) => {
  const [bx, bz] = ring[(i + 1) % ring.length];
  return (az > z) !== (bz > z) && x < ax + (bx - ax) * (z - az) / (bz - az) ? !hit : hit;
}, false);

// Vertices on the outline of a union. Vertices buried inside a neighbouring polygon are skipped.
function outlineVertices(rings) {
  return rings.flatMap((ring, r) => ring.filter(([x, z]) => !rings.some((other, o) =>
    o !== r && insideRing(x, z, other) && boundaryDistance(x, z, [other]) > 0.3)));
}

/** Largest distance from an outline vertex of either set to the other set's outline. */
export function largestOffset(a, b) {
  let worst = { meters: 0, at: null, from: null };
  for (const [from, rings, target] of [['model', a, b], ['survey', b, a]]) {
    for (const [x, z] of outlineVertices(rings)) {
      const meters = boundaryDistance(x, z, target);
      if (meters > worst.meters) worst = { meters, at: [x, z], from };
    }
  }
  return worst;
}

function bounds(rings) {
  const pts = rings.flat();
  return [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])),
    Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
}
const touches = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

// Median bare-earth grade 2 m outside an extrusion outline. The DEM is interpolated under
// roofs, so samples on the outside are the measured ground. Samples inside a sibling part are skipped.
export function featureGrade(rings, sampleElevation) {
  const grades = rings.flatMap((ring) => {
    const sign = Math.sign(ring.reduce((sum, [x, z], i) => {
      const [nx, nz] = ring[(i + 1) % ring.length];
      return sum + x * nz - nx * z;
    }, 0));
    return ring.flatMap(([ax, az], i) => {
      const [bx, bz] = ring[(i + 1) % ring.length];
      const span = Math.hypot(bx - ax, bz - az);
      if (span < 0.05) return [];
      // Outward normal for a ring of the given winding in x/z.
      const nx = sign * (bz - az) / span, nz = -sign * (bx - ax) / span;
      return Array.from({ length: Math.max(1, Math.round(span)) }, (_, k) => {
        const t = (k + 0.5) / Math.max(1, Math.round(span));
        return [ax + (bx - ax) * t + nx * 2, az + (bz - az) * t + nz * 2];
      });
    });
  }).filter(([x, z]) => !rings.some((ring) => insideRing(x, z, ring)))
    .map(([x, z]) => sampleElevation(x, z)).sort((a, b) => a - b);
  return grades[Math.floor(grades.length / 2)];
}

const round = (n, digits = 2) => Number(n.toFixed(digits));

/**
 * id: building id; volumes: compiled volumes (site-local rings, tops above the site datum);
 * toWorld(x, z) -> [x, z]; datum: ground elevation of the site origin; spec: the building spec
 * (for `dataWaivers`). Returns { footprint, heights, findings }.
 */
/** The campus facility footprint that best overlaps a set of ground-level rings (world x/z). */
export function matchFacility(groundRings, references) {
  const groundBox = bounds(groundRings);
  return references.facilities.filter(({ rings }) => touches(bounds(rings), groundBox))
    .map((candidate) => ({ candidate, ...overlap(groundRings, candidate.rings, 0.25) }))
    .sort((p, q) => q.intersection - p.intersection)[0];
}

/** Median bare-earth grade around the building's facility footprint, or undefined without a match. */
export function buildingGrade(groundRings, references, sampleElevation) {
  const facility = matchFacility(groundRings, references);
  return facility?.intersection > 0 ? featureGrade(facility.candidate.rings, sampleElevation) : undefined;
}

export function checkSurveyData({ id, volumes, toWorld: local, sampleElevation, datum, spec, references }) {
  const findings = [];
  const waivers = spec?.dataWaivers ?? {};
  const world = volumes.map((volume) => ({ ...volume, world: volume.ring.map(([x, z]) => local(x, z)) }));
  const source = (volume) => `src/world/buildingSpecs/${id}.json#volumes/${volume.id}`;

  // Footprint: ground-level volumes against the campus survey polygon.
  const ground = world.filter((volume) => !volume.supports?.length && !(volume.floorBase > 0));
  const groundRings = ground.map(({ world: ring }) => ring);
  const facility = matchFacility(groundRings, references);
  let footprint;
  if (!facility || facility.intersection <= 0) {
    footprint = { facility: null };
    findings.push({ source: `src/world/buildingSpecs/${id}.json`, kind: 'footprint-mismatch',
      reason: 'no campus facility footprint overlaps the ground-level volumes' });
  } else {
    const outline = facility.candidate.rings;
    const fit = overlap(groundRings, outline);
    const offset = largestOffset(groundRings, outline);
    const perVolume = ground.map((volume) => {
      const own = overlap([volume.world], outline);
      return { volume: volume.id, areaM2: round(own.areaA, 1), insideGisRatio: round(own.intersection / own.areaA, 3) };
    });
    footprint = {
      facility: `${facility.candidate.name} (FacilityID ${facility.candidate.id})`,
      iou: round(fit.iou, 3), modelAreaM2: round(fit.areaA, 1), gisAreaM2: round(fit.areaB, 1),
      largestOffsetMeters: round(offset.meters), largestOffsetAt: offset.at?.map((n) => round(n, 1)),
      largestOffsetFrom: offset.from, perVolume,
      thresholds: { minIou: FOOTPRINT_MIN_IOU, maxOffsetMeters: FOOTPRINT_MAX_OFFSET_METERS },
    };
    const failing = fit.iou < FOOTPRINT_MIN_IOU || offset.meters > FOOTPRINT_MAX_OFFSET_METERS;
    if (failing && waivers.footprint?.reason) footprint.waived = waivers.footprint.reason;
    else if (failing) {
      findings.push({ source: `src/world/buildingSpecs/${id}.json`, kind: 'footprint-mismatch',
        facility: footprint.facility, iou: footprint.iou, largestOffsetMeters: footprint.largestOffsetMeters,
        at: footprint.largestOffsetAt });
    }
  }

  // Heights: each volume's roof above the building's base grade, against the LiDAR extrusion height.
  // The base grade is the median bare-earth DEM 2 m outside the facility ground footprint. Every
  // extrusion of one building (podium parts and tower) is measured from that one base.
  const groundGrade = facility?.intersection > 0 ? featureGrade(facility.candidate.rings, sampleElevation) : undefined;
  const parts = references.extrusions.flatMap((feature) => feature.rings.map((ring) => ({ feature, ring })));
  const heights = world.map((volume) => {
    const box = bounds([volume.world]);
    // Match against individual parts of multipolygon extrusions (each podium is one part).
    const match = parts.filter(({ ring }) => touches(bounds([ring]), box))
      .map(({ feature: candidate, ring }) => ({ candidate, ...overlap([volume.world], [ring], 0.25) }))
      .sort((p, q) => q.iou - p.iou)[0];
    const roofAsl = datum + volume.top;
    const result = { volume: volume.id, roofAboveDatumMeters: round(volume.top) };
    if (!match || match.iou < 0.5) {
      findings.push({ source: source(volume), kind: 'height-mismatch', reason: 'no LiDAR extrusion matches this volume',
        roofAboveDatumMeters: result.roofAboveDatumMeters });
      return { ...result, lidar: null };
    }
    const { candidate } = match;
    const grade = groundGrade ?? featureGrade(candidate.rings, sampleElevation);
    const measured = roofAsl - grade;
    const lidar = references.lidar.find((entry) => entry.gisName === candidate.name && entry.caan === candidate.caan);
    const lidarMeters = lidar?.heightMeters ?? round(candidate.heightFeet * 0.3048);
    const difference = measured - lidarMeters;
    Object.assign(result, {
      gradeAboveDatumMeters: round(grade - datum), measuredMeters: round(measured),
      lidarMeters, lidarSource: lidar ? `lidar_building_heights.json ${lidar.osm}` : `${candidate.file} "${candidate.name}"`,
      lidarIou: round(match.iou, 3), differenceMeters: round(difference), toleranceMeters: HEIGHT_TOLERANCE_METERS,
    });
    // Elevated volumes (towers) have no ground-level facility outline. Their footprint is checked
    // against the matching extrusion polygon from the same campus survey.
    if (volume.floorBase > 0 && match.iou < FOOTPRINT_MIN_IOU && !waivers.footprint?.reason) {
      findings.push({ source: source(volume), kind: 'footprint-mismatch', extrusion: candidate.name,
        iou: round(match.iou, 3) });
    }
    if (Math.abs(difference) > HEIGHT_TOLERANCE_METERS) {
      const waiver = waivers.heights?.[volume.id];
      if (waiver?.reason) result.waived = waiver.reason;
      else findings.push({ source: source(volume), kind: 'height-mismatch', measuredMeters: result.measuredMeters,
        lidarMeters, differenceMeters: result.differenceMeters });
    }
    return result;
  });
  return { footprint, heights, findings };
}
