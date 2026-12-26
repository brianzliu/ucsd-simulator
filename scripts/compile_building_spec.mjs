// Resolve authored facade and door controls against surveyed rings and the 1 m terrain.
// The same runs feed Blender and the survey collider manifest.
import { buildEdgeParts, resolvePartSpec } from './facade_parts.mjs';

const systems = new Set(['residential', 'podium', 'storefront', 'curtain', 'solid']);
const evidenceLevels = new Set(['photo-fitted', 'inferred', 'unknown']);

function inside(x, z, ring) {
  let result = false;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i];
    const [bx, bz] = ring[(i + 1) % ring.length];
    if ((az > z) !== (bz > z) && x < ax + (bx - ax) * (z - az) / (bz - az)) result = !result;
  }
  return result;
}

function distanceToRing(x, z, ring) {
  return Math.min(...ring.map(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length];
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - ax - dx * t, z - az - dz * t);
  }));
}

export function compileBuildingSpec(spec, site, survey, sampleLocalElevation) {
  const fail = (problem) => { throw new Error(`Building spec ${site.id}: ${problem}`); };
  if (spec.version !== 1 || spec.id !== site.id || spec.survey !== 'northCampusTrace.json' ||
      !Array.isArray(spec.references) || !spec.references.length || !Array.isArray(spec.doors) ||
      !spec.volumes || survey.length !== Object.keys(spec.volumes).length ||
      !survey.every(({ id }) => Object.hasOwn(spec.volumes, id))) fail('invalid survey or volume list');
  if (![undefined, 'survey-datum', 'facility-grade'].includes(spec.heightBase)) fail('invalid heightBase');
  // A waiver records why the survey or LiDAR data is wrong for this building. It needs a reason.
  const waivers = spec.dataWaivers ?? {};
  if (typeof waivers !== 'object' || Object.keys(waivers).some((key) => !['footprint', 'heights'].includes(key)) ||
      (waivers.footprint && !(typeof waivers.footprint.reason === 'string' && waivers.footprint.reason.length > 20)) ||
      Object.entries(waivers.heights ?? {}).some(([volume, waiver]) => !Object.hasOwn(spec.volumes, volume) ||
        !(typeof waiver?.reason === 'string' && waiver.reason.length > 20))) fail('invalid dataWaivers');

  const seenEntries = new Set();
  const declaredDoors = new Map();
  const findings = [];
  const facadeReview = [];
  for (const door of spec.doors) {
    if (seenEntries.has(door.entry) || declaredDoors.has(door.portal) ||
        !site.doorPortals.some(({ id, label }) => id === door.portal && label === door.entry) ||
        !Number.isFinite(door.width) || door.width < 1.2 || door.width > 8 ||
        !Number.isFinite(door.canopy) || door.canopy < 0 || door.canopy > 2 ||
        !Number.isFinite(door.landingDepth) || door.landingDepth < 0 || door.landingDepth > 1.2) {
      fail(`invalid door ${door.entry}`);
    }
    seenEntries.add(door.entry);
    declaredDoors.set(door.portal, door);
  }
  if (site.doorPortals.some(({ id }) => !declaredDoors.has(id))) fail('missing entrance specification');

  const colliders = [];
  // Points that arcade columns keep clear of: surveyed entries and their portals.
  const clearPoints = [
    ...survey.flatMap(({ entrances = [] }) => entrances.map(({ x, z }) => [x, z])),
    ...site.doorPortals.map(({ localOffset: [x, , z] }) => [x, z]),
  ];
  // A point is covered when another volume's roof is at or above the given level there.
  const covered = (self) => (x, z, level) => survey.some((other) => other.id !== self &&
    other.top >= level - 0.3 && inside(x, z, other.ring));
  const volumes = survey.map((volume) => {
    const { id, ring, top, floorBase, bottom } = volume;
    const authored = spec.volumes[id];
    const validateFacade = ({ facade, evidence, reference, bayMeters }, where) => {
      if (!systems.has(facade) || !evidenceLevels.has(evidence) ||
          (evidence === 'photo-fitted' && !spec.references.includes(reference)) ||
          (bayMeters !== undefined && (!Number.isFinite(bayMeters) || bayMeters < 1 || bayMeters > 6))) {
        fail(`invalid facade at ${where}`);
      }
    };
    validateFacade(authored, id);
    const roof = authored.roof;
    if (roof?.surface !== 'membrane' || !Number.isFinite(roof.parapetMeters) ||
        roof.parapetMeters < 0 || roof.parapetMeters > 1) fail(`invalid roof at ${id}`);
    for (const [edge, spec] of Object.entries(authored.edges ?? {})) {
      if (!/^(0|[1-9]\d*)$/.test(edge) || Number(edge) >= ring.length) fail(`unknown edge ${id}/${edge}`);
      validateFacade({ ...authored, ...spec, parts: undefined }, `${id}/${edge}`);
    }
    // Shared facade parts: per volume (optionally limited to `edges`) or per edge override.
    const source = `src/world/buildingSpecs/${site.id}.json#volumes/${id}`;
    if (authored.parts !== undefined && !Array.isArray(authored.parts)) fail(`invalid parts on ${id}`);
    const volumeParts = (authored.parts ?? []).map((part, k) => {
      const resolved = resolvePartSpec(part, `${id}/parts/${k}`, spec.references, fail);
      if (resolved.edges?.some((edge) => edge < 0 || edge >= ring.length)) fail(`unknown edge in ${id}/parts/${k}`);
      return { ...resolved, source: `${source}/parts/${k}` };
    });
    const edgeParts = (index) => {
      const own = authored.edges?.[index]?.parts;
      if (own !== undefined && !Array.isArray(own)) fail(`invalid parts on ${id}/${index}`);
      return [
        ...volumeParts.filter(({ edges }) => !edges || edges.includes(index)),
        ...(own ?? []).map((part, k) => ({ ...resolvePartSpec(part, `${id}/${index}/parts/${k}`, spec.references, fail),
          source: `${source}/edges/${index}/parts/${k}` })),
      ];
    };
    const partPrimitives = [];
    const overhang = authored.overhang;
    if (volume.supports.length && (!['extend-to-grade', 'covered'].includes(overhang?.treatment) ||
        !Number.isFinite(overhang.porchRadius) || overhang.porchRadius < 0 || overhang.porchRadius > 8)) {
      fail(`declare overhang treatment on ${id}`);
    }
    const edges = ring.map(([x, z], index) => {
      const [nextX, nextZ] = ring[(index + 1) % ring.length];
      const dx = nextX - x, dz = nextZ - z;
      const length = Math.hypot(dx, dz);
      if (length <= 0.001) fail(`zero length at ${id}/${index}`);
      const at = (u) => [x + dx * u / length, z + dz * u / length];
      const edgeSource = `${source}/edges/${index}`;
      const { facade, evidence, reference, bayMeters } = { ...authored, ...authored.edges?.[index] };
      const parts = edgeParts(index);
      const separate = volume.kind === 'tower' || Object.hasOwn(authored.edges ?? {}, index);
      facadeReview.push({ source: edgeSource, facade, evidence, reference, length,
        ends: [[x, z], [nextX, nextZ]], bottom, top,
        ...(parts.length ? { parts: parts.map(({ part, evidence, reference, source }) => ({ part, evidence, reference, source })) } : {}) });
      if (facade === 'solid' && length > 8) findings.push({ source: edgeSource, kind: 'blank-wall', meters: length });
      const base = volume.supports.length ? floorBase : bottom;
      const wall = (tag, start, end, low, high, depth = 0) => {
        if (end - start < 0.01 || high - low < 0.01) return;
        const [cx, cz] = at((start + end) / 2);
        colliders.push({
          id: `${site.id}_mesh_${id}_${index}_${tag}`, cx: cx + dz * depth / length,
          cy: (low + high) / 2, cz: cz - dx * depth / length,
          halfW: (end - start) / 2 + 0.02, halfH: (high - low) / 2, halfD: 0.15,
          rotY: Math.atan2(-dz, dx), walkableTop: false, source: edgeSource,
        });
      };
      const door = volume.entrances.map((entry) => {
        const u = ((entry.x - x) * dx + (entry.z - z) * dz) / length;
        const [px, pz] = at(u);
        return { entry, u, separation: Math.hypot(px - entry.x, pz - entry.z) };
      }).find(({ u, separation }) => separation < 0.01 && u > 0.1 && u < length - 0.1);
      let entrance;
      if (door) {
        const { entry, u } = door;
        const metadata = spec.doors.find(({ entry: name }) => name === entry.name);
        if (!metadata) fail(`door has no declaration at ${id}/${index}`);
        const half = Math.min(metadata.width / 2, u - 0.07, length - u - 0.07);
        if (half < 0.6) fail(`door does not fit on ${id}/${index}`);
        const low = Math.max(bottom, entry.ground - 0.03);
        const head = Math.min(top - 0.32, Math.max(low + 3.18, floorBase + 2.7));
        if (head < low + 2) fail(`insufficient entrance height at ${id}/${index}`);
        const portal = site.doorPortals.find(({ id }) => id === metadata.portal);
        const [portalX, , portalZ] = portal.localOffset;
        const portalGrade = sampleLocalElevation(portalX, portalZ);
        const gradeDifference = entry.ground - portalGrade;
        if (Math.abs(gradeDifference) > 0.2) {
          findings.push({ source: edgeSource, kind: 'entrance-grade', portal: portal.id, meters: gradeDifference });
        }
        const landingHalf = Math.min(half, 1.45);
        const depth = metadata.landingDepth;
        const floorSamples = [u - landingHalf, u, u + landingHalf].flatMap((position) => {
          const [px, pz] = at(position);
          return [0, depth / 2, depth].map((step) => sampleLocalElevation(px + dz * step / length, pz - dx * step / length));
        });
        const minGrade = Math.min(...floorSamples);
        const maxGrade = Math.max(entry.ground, ...floorSamples);
        let landing;
        if (depth > 0 && maxGrade - minGrade <= 0.17 && maxGrade - entry.ground <= 0.045) {
          landing = { left: u - landingHalf, right: u + landingHalf, depth, low: minGrade - 0.08, top: maxGrade + 0.02 };
          const [cx, cz] = at(u);
          colliders.push({
            id: `${site.id}_mesh_${id}_${index}_landing`, cx: cx + dz * depth / (2 * length),
            cy: (landing.low + landing.top) / 2, cz: cz - dx * depth / (2 * length),
            halfW: landingHalf, halfH: (landing.top - landing.low) / 2, halfD: depth / 2,
            rotY: Math.atan2(-dz, dx), walkableTop: true, source: edgeSource,
          });
        } else if (depth > 0) {
          findings.push({ source: edgeSource, kind: 'landing-grade', portal: portal.id, meters: maxGrade - minGrade });
        }
        entrance = { ...entry, u, left: u - half, right: u + half, low, head, canopy: metadata.canopy, portal: portal.id, landing };
        wall('left', 0, entrance.left, base, top);
        wall('right', entrance.right, length, base, top);
        wall('header', entrance.left, entrance.right, head, top);
        wall('threshold', entrance.left, entrance.right, base, low);
        wall('door', entrance.left, entrance.right, low, head, -0.30);
      } else {
        wall('wall', 0, length, base, top);
      }
      const groundRuns = [];
      const openRuns = [];
      if (volume.supports.length) {
        // Classify 0.5 m cells under an elevated volume: supported by a lower volume, an open
        // porch near an entrance, or unsupported. Unsupported cells either extend to grade or stay open.
        const cells = Math.max(1, Math.ceil(length / 0.5));
        let start = null, openStart = null;
        for (let cell = 0; cell <= cells; cell++) {
          const [sx, sz] = at((cell + 0.5) * length / cells);
          const supported = cell < cells && volume.supports.some((ring) => inside(sx, sz, ring) || distanceToRing(sx, sz, ring) < 0.7);
          const porch = cell < cells && volume.porches.some(([px, pz]) => Math.hypot(sx - px, sz - pz) < overhang.porchRadius);
          const filled = cell < cells && !supported && !porch && overhang.treatment === 'extend-to-grade';
          const open = cell < cells && !supported && !filled;
          if (filled) {
            start ??= cell;
          } else if (start !== null) {
            const from = start * length / cells, to = cell * length / cells;
            const ground = Math.max(...Array.from({length: cell - start + 1}, (_, i) =>
              sampleLocalElevation(...at(from + (to - from) * i / (cell - start)))));
            groundRuns.push({ from, to, grade: Math.max(bottom, Math.min(base, ground + 0.05)) });
            wall(`ground_${start}`, from, to, bottom, base);
            start = null;
          }
          if (open) openStart ??= cell;
          else if (openStart !== null) {
            openRuns.push([openStart * length / cells, cell * length / cells]);
            openStart = null;
          }
        }
      }
      if (parts.length) {
        const built = buildEdgeParts({
          parts, volume, ground: sampleLocalElevation, clearPoints, isCovered: covered(id),
          edge: { index, x, z, dx, dz, length, entrance, groundRuns, openRuns },
          idPrefix: `${site.id}_mesh_${id}_${index}_part`,
        });
        partPrimitives.push(...built.primitives);
        colliders.push(...built.colliders);
      }
      return { facade, evidence, reference, bayMeters, entrance, groundRuns,
        source: separate || entrance ? edgeSource : source };
    });
    return { ...volume, edges, source, roof, partPrimitives };
  });
  if (volumes.flatMap(({ edges }) => edges.filter(({ entrance }) => entrance)).length !== spec.doors.length) {
    fail('a surveyed entrance could not be assigned to exactly one facade edge');
  }
  return { volumes, colliders, findings, facadeReview };
}
