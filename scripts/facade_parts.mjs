// Shared facade parts for building specs: slab edges, fins, arcades, canopies and guard rails.
// Each part resolves to simple primitives in site-local metres. The Blender exporter draws the
// primitives and the collider manifest uses the same boxes, so the mesh and collision match.
//
// Primitive shapes:
//   box      { cx, cy, cz, halfW, halfH, halfD, rotY }   same frame as a survey collider
//   cylinder { x, z, y0, y1, radius }
//   beam     { a: [x, y, z], b: [x, y, z], width }        thin square member between two points
// Materials are indices into the north campus palette (scripts/model_north_campus_blender.py).
export const PART_MATERIALS = { concrete: 0, panel: 1, shadow: 4, glass: 5, aluminum: 6, seam: 8, rail: 22 };

const KINDS = {
  'slab-edge': { everyFloors: [1, 4, 1], depth: [0.1, 1.2, 0.35], thickness: [0.1, 0.5, 0.25] },
  fin: { spacing: [0.6, 6, 1.5], depth: [0.1, 1, 0.3], width: [0.04, 0.3, 0.08] },
  arcade: { spacing: [2, 10, 6], radius: [0.15, 0.6, 0.3], inset: [-1, 3, 0.8], clearance: [0, 6, 2.5] },
  canopy: { depth: [0.5, 1.4, 1.2], thickness: [0.1, 0.4, 0.2] },
  'guard-rail': { height: [0.9, 1.4, 1.07], inset: [0, 1, 0.25], postSpacing: [0.8, 3, 1.5] },
};
const MATERIAL_DEFAULTS = { 'slab-edge': 'panel', fin: 'aluminum', arcade: 'concrete', canopy: 'shadow', 'guard-rail': 'rail' };
const EVIDENCE = new Set(['photo-fitted', 'inferred', 'unknown']);

/** Validate a part entry and fill defaults. `fail` throws with the given message. */
export function resolvePartSpec(part, where, references, fail) {
  const ranges = KINDS[part?.part];
  if (!ranges) fail(`unknown part at ${where}`);
  if (!EVIDENCE.has(part.evidence) || (part.evidence === 'photo-fitted' && !references.includes(part.reference)) ||
      (part.reference !== undefined && !references.includes(part.reference))) fail(`invalid part evidence at ${where}`);
  const out = { ...part };
  for (const [key, [min, max, fallback]] of Object.entries(ranges)) {
    if (part[key] === undefined) out[key] = fallback;
    else if (!Number.isFinite(part[key]) || part[key] < min || part[key] > max) fail(`${key} out of range at ${where}`);
  }
  const range = part.range ?? [0, 1];
  if (!Array.isArray(range) || range.length !== 2 || !(range[0] >= 0 && range[1] <= 1 && range[0] < range[1])) {
    fail(`invalid range at ${where}`);
  }
  out.range = range;
  if (part.edges !== undefined && (!Array.isArray(part.edges) || !part.edges.every(Number.isInteger))) fail(`invalid edges at ${where}`);
  out.material = part.material ?? MATERIAL_DEFAULTS[part.part];
  if (!Object.hasOwn(PART_MATERIALS, out.material)) fail(`unknown material at ${where}`);
  if (part.part === 'arcade' && part.span !== undefined && part.span !== 'overhang') fail(`arcade span must be "overhang" at ${where}`);
  if (part.part === 'arcade' && part.height !== undefined && !Number.isFinite(part.height)) fail(`invalid arcade height at ${where}`);
  if (part.part === 'canopy' && part.at !== undefined && part.at !== 'door') fail(`canopy at must be "door" at ${where}`);
  if (part.part === 'guard-rail' && !['picket', 'glass'].includes(part.style ?? 'picket')) fail(`invalid rail style at ${where}`);
  if (part.part === 'guard-rail' && part.at !== undefined && part.at !== 'roof' && !Number.isFinite(part.at)) fail(`invalid rail level at ${where}`);
  return out;
}

// Merge sorted [from, to] runs and clip them to [lo, hi].
function clip(runs, lo, hi) {
  return runs.map(([a, b]) => [Math.max(a, lo), Math.min(b, hi)]).filter(([a, b]) => b - a > 0.05);
}
function subtract(runs, gaps) {
  let out = runs;
  for (const [g0, g1] of gaps) {
    out = out.flatMap(([a, b]) => [[a, Math.min(b, g0)], [Math.max(a, g1), b]]).filter(([a, b]) => b - a > 0.05);
  }
  return out;
}

/**
 * Resolve the parts on one edge.
 * edge: { index, x, z, dx, dz, length, entrance, groundRuns, openRuns, freeRuns(level, test) }
 * volume: { top, floorBase, bottom, floors }
 * Returns { primitives, colliders }.
 */
export function buildEdgeParts({ parts, edge, volume, ground, clearPoints, isCovered, idPrefix }) {
  const primitives = [];
  const colliders = [];
  const { x, z, dx, dz, length, entrance } = edge;
  const ux = dx / length, uz = dz / length;
  const rotY = Math.atan2(-dz, dx);
  // Outward normal of a counter-clockwise survey ring (matches the exporter's pt()).
  const nx = uz, nz = -ux;
  const at = (u, out = 0) => [x + ux * u + nx * out, z + uz * u + nz * out];
  const box = (u0, u1, y0, y1, o0, o1) => {
    const [cx, cz] = at((u0 + u1) / 2, (o0 + o1) / 2);
    return { shape: 'box', cx, cy: (y0 + y1) / 2, cz, halfW: (u1 - u0) / 2, halfH: (y1 - y0) / 2,
      halfD: Math.abs(o1 - o0) / 2, rotY };
  };
  const floorHeight = (volume.top - volume.floorBase) / Math.max(1, volume.floors);
  const doorGap = entrance ? [[entrance.left - 0.2, entrance.right + 0.2]] : [];

  parts.forEach((part) => {
    const source = part.source;
    const material = PART_MATERIALS[part.material];
    const lo = part.range[0] * length, hi = part.range[1] * length;
    const push = (primitive) => primitives.push({ ...primitive, material, source });
    // Stable collider ids follow the part's entry in the spec (edge-level entries get an e prefix).
    const entry = (/\/edges\/\d+\/parts\//.test(source) ? 'e' : '') + source.split('/parts/').pop();
    const block = (primitive, tag) => colliders.push({
      id: `${idPrefix}_${entry}_${tag}`, cx: primitive.cx, cy: primitive.cy, cz: primitive.cz,
      halfW: primitive.halfW, halfH: primitive.halfH, halfD: Math.max(primitive.halfD, 0.05),
      rotY: primitive.rotY, walkableTop: false, source,
    });

    if (part.part === 'slab-edge') {
      const lines = [];
      const startFloor = volume.floorBase > 0 ? 0 : 1;
      for (let floor = startFloor; floor < volume.floors; floor += 1) {
        if (floor % part.everyFloors === 0) lines.push({ y: volume.floorBase + floor * floorHeight, runs: [[lo, hi]] });
      }
      for (const run of edge.groundRuns) {
        const levels = Math.max(1, Math.round((volume.floorBase - run.grade) / floorHeight));
        for (let level = 1; level < levels; level += 1) {
          if (level % part.everyFloors) continue;
          lines.push({ y: run.grade + level * (volume.floorBase - run.grade) / levels, runs: clip([[run.from, run.to]], lo, hi) });
        }
      }
      for (const { y, runs } of lines) {
        const open = entrance && y > entrance.low - 0.3 && y < entrance.head + 0.6 ? subtract(runs, doorGap) : runs;
        for (const [a, b] of open) push(box(a, b, y - part.thickness, y, 0, part.depth));
      }
    } else if (part.part === 'fin') {
      const count = Math.max(1, Math.floor((hi - lo) / part.spacing));
      const pitch = (hi - lo) / count;
      for (let i = 0; i <= count; i += 1) {
        const u = Math.min(length - part.width, Math.max(part.width, lo + pitch * i));
        if (doorGap.some(([a, b]) => u > a && u < b)) continue;
        const run = edge.groundRuns.find(({ from, to }) => u >= from && u <= to);
        const y0 = run ? run.grade : volume.floorBase > 0 ? volume.floorBase : Math.max(volume.bottom, ground(...at(u)));
        const fin = box(u - part.width / 2, u + part.width / 2, y0, volume.top, 0, part.depth);
        push(fin);
        if (y0 < ground(...at(u, part.depth / 2)) + 2.4) block(fin, `fin_${i}`);
      }
    } else if (part.part === 'arcade') {
      const top = part.height ?? (volume.floorBase > 0 ? volume.floorBase : undefined);
      if (top === undefined) throw new Error(`${source}: arcade on a ground volume needs a height`);
      const runs = clip(part.span === 'overhang' ? edge.openRuns : [[0, length]], lo, hi);
      runs.forEach(([a, b], r) => {
        const count = Math.max(1, Math.round((b - a) / part.spacing));
        for (let i = 0; i <= count; i += 1) {
          const u = Math.min(b - part.radius, Math.max(a + part.radius, a + (b - a) * i / count));
          const [cx, cz] = at(u, -part.inset);
          if (clearPoints.some(([px, pz]) => Math.hypot(px - cx, pz - cz) < part.clearance)) continue;
          const y0 = Math.max(volume.bottom, ground(cx, cz) - 0.3);
          push({ shape: 'cylinder', x: cx, z: cz, y0, y1: top, radius: part.radius });
          block({ cx, cy: (y0 + top) / 2, cz, halfW: part.radius, halfH: (top - y0) / 2, halfD: part.radius, rotY }, `column_${r}_${i}`);
        }
        push(box(a, b, top - 0.55, top, -part.inset - 0.3, -part.inset + 0.3));
      });
    } else if (part.part === 'canopy') {
      let a = lo, b = hi, y = part.height;
      if (part.at === 'door') {
        // A door canopy only applies to edges that carry a surveyed entrance.
        if (!entrance) return;
        a = entrance.left - 0.16; b = entrance.right + 0.16; y = entrance.head + 0.04;
      }
      if (!Number.isFinite(y)) throw new Error(`${source}: canopy needs a height or at: "door"`);
      push(box(a, b, y, y + part.thickness, 0, part.depth));
      primitives.push({ ...box(a, b, y + part.thickness, y + 0.43, part.depth - 0.06, part.depth), material, source });
      primitives.push({ ...box(a, b, y + 0.01, y + 0.02, 0.02, part.depth - 0.06), material: PART_MATERIALS.seam, source });
      for (const u of [a + 0.35, b - 0.35]) {
        const [px, pz] = at(u, part.depth - 0.1);
        const [wx, wz] = at(u, 0.02);
        primitives.push({ shape: 'beam', a: [wx, y + 1.1, wz], b: [px, y + part.thickness, pz], width: 0.04,
          material: PART_MATERIALS.aluminum, source });
      }
      if (part.at === 'door') entrance.canopyPart = part.depth;
    } else if (part.part === 'guard-rail') {
      const base = part.at === undefined || part.at === 'roof' ? volume.top : part.at;
      // Skip lengths under a taller volume or continuous with a neighbouring roof at the same level.
      const cells = Math.max(1, Math.ceil((hi - lo) / 0.5));
      const runs = [];
      let start = null;
      for (let c = 0; c <= cells; c += 1) {
        const u = lo + (c + 0.5) * (hi - lo) / cells;
        const free = c < cells && !isCovered(...at(u, 0.4), base) && !isCovered(...at(u, -part.inset - 0.2), base);
        if (free) start ??= lo + c * (hi - lo) / cells;
        else if (start !== null) { runs.push([start, lo + c * (hi - lo) / cells]); start = null; }
      }
      const o = -part.inset;
      runs.forEach(([a, b], r) => {
        if (b - a < 0.6) return;
        const top = base + part.height;
        push(box(a, b, top - 0.05, top, o - 0.03, o + 0.03));
        push(box(a, b, base + 0.08, base + 0.12, o - 0.02, o + 0.02));
        const posts = Math.max(1, Math.round((b - a) / part.postSpacing));
        for (let i = 0; i <= posts; i += 1) {
          const u = a + (b - a) * i / posts;
          push(box(Math.max(a, u - 0.025), Math.min(b, u + 0.025), base, top - 0.05, o - 0.025, o + 0.025));
        }
        if (part.style === 'glass') {
          primitives.push({ ...box(a, b, base + 0.12, top - 0.07, o - 0.006, o + 0.006), material: PART_MATERIALS.glass, source });
        } else {
          const pickets = Math.max(1, Math.round((b - a) / 0.4));
          for (let i = 1; i < pickets; i += 1) {
            const u = a + (b - a) * i / pickets;
            push(box(u - 0.01, u + 0.01, base + 0.12, top - 0.05, o - 0.01, o + 0.01));
          }
        }
        block(box(a, b, base, top, o - 0.05, o + 0.05), `rail_${r}`);
      });
    }
  });
  return { primitives, colliders };
}
