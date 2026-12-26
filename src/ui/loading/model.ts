/** The file written by scripts/build_loading_model.mjs. */
export interface LoadingModel {
  minX: number; minZ: number; span: number; step: number; cell: number; sea: number;
  heights: number[]; cells: string;
  blocks: [base: number, height: number, colour: number, outline: number[], roof: number[]][];
  strips: [width: number, road: number, lift: number, line: number[]][];
  trees: number[];
}

/** Distance from Geisel at which something appears, 0 to 1. The middle of campus takes most of the time. */
const REACH = 3200;
export const order = (x: number, z: number) => Math.min(1, Math.hypot(x, z) / REACH) ** 0.6;

export function buildModel(model: LoadingModel) {
  const { minX, minZ, span, step, cell } = model;
  const count = span / step + 1;
  const heights = new Float32Array(count * count);
  for (let j = 0, k = 0; j < count; j++) {
    for (let i = 0, y = 0; i < count; i++, k++) heights[k] = (y += model.heights[k]) / 10;
  }
  const groundY = (x: number, z: number) => {
    const u = Math.max(0, Math.min(count - 1.001, (x - minX) / step)), v = Math.max(0, Math.min(count - 1.001, (z - minZ) / step));
    const i = Math.floor(u), j = Math.floor(v), fx = u - i, fz = v - j, k = j * count + i;
    return (heights[k] * (1 - fx) + heights[k + 1] * fx) * (1 - fz) + (heights[k + count] * (1 - fx) + heights[k + count + 1] * fx) * fz;
  };

  // Ground: position and the slope for shading.
  const ground = new Float32Array(count * count * 5);
  for (let j = 0, k = 0; j < count; j++) {
    for (let i = 0; i < count; i++, k++) {
      const west = heights[k - (i > 0 ? 1 : 0)], east = heights[k + (i < count - 1 ? 1 : 0)];
      const north = heights[k - (j > 0 ? count : 0)], south = heights[k + (j < count - 1 ? count : 0)];
      ground.set([minX + i * step, heights[k], minZ + j * step, (west - east) / (2 * step), (north - south) / (2 * step)], k * 5);
    }
  }
  const groundIndex = new Uint32Array((count - 1) ** 2 * 6);
  for (let j = 0, o = 0; j < count - 1; j++) {
    for (let i = 0; i < count - 1; i++, o += 6) {
      const k = j * count + i;
      groundIndex.set([k, k + count, k + 1, k + 1, k + count, k + count + 1], o);
    }
  }

  // Solids: position, the height it rises from, normal, colour, order.
  const blocks: number[] = [], strips: number[] = [];
  for (const [base, height, colour, outline, roof] of model.blocks) {
    const n = outline.length / 2, top = base + height;
    let cx = 0, cz = 0;
    for (let i = 0; i < n; i++) { cx += outline[i * 2] / n; cz += outline[i * 2 + 1] / n; }
    // The outline on the plan lies on the highest ground under it, so no slope hides it.
    let floor = groundY(cx, cz);
    for (let i = 0; i < n; i++) floor = Math.max(floor, groundY(outline[i * 2], outline[i * 2 + 1]));
    const at = order(cx, cz);
    // Pale card, with a little of the real roof in it.
    const tint = [16, 8, 0].map((shift) => 0.62 * 0.96 + 0.38 * ((colour >> shift) & 255) / 255);
    const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, shade: number) =>
      blocks.push(x, y, z, floor + 0.8, nx, ny, nz, tint[0] * shade, tint[1] * shade, tint[2] * shade, at);
    for (const i of roof) put(outline[i * 2], top, outline[i * 2 + 1], 0, 1, 0, 1);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, ax = outline[i * 2], az = outline[i * 2 + 1], bx = outline[j * 2], bz = outline[j * 2 + 1];
      const length = Math.hypot(bx - ax, bz - az) || 1, nx = (bz - az) / length, nz = (ax - bx) / length;
      const corner = (x: number, z: number, up: boolean) => put(x, up ? top : base, z, nx, 0, nz, up ? 0.98 : 0.74);
      corner(ax, az, false); corner(bx, bz, true); corner(bx, bz, false);
      corner(ax, az, false); corner(ax, az, true); corner(bx, bz, true);
    }
  }
  for (const [width, road, lift, line] of model.strips) {
    const points: [number, number][] = [];
    for (let i = 0; i + 3 < line.length; i += 2) {
      const [ax, az, bx, bz] = line.slice(i, i + 4), parts = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
      for (let k = i ? 1 : 0; k <= parts; k++) points.push([ax + (bx - ax) * k / parts, az + (bz - az) * k / parts]);
    }
    const tone = road ? [0.44, 0.49, 0.58] : lift ? [0.86, 0.87, 0.88] : [0.9, 0.88, 0.83];
    const edges = points.map(([x, z], i) => {
      const [px, pz] = points[Math.max(0, i - 1)], [qx, qz] = points[Math.min(points.length - 1, i + 1)];
      const length = Math.hypot(qx - px, qz - pz) || 1, u = -(qz - pz) / length * width / 2, v = (qx - px) / length * width / 2;
      const y = Math.max(groundY(x, z), groundY(x + u, z + v), groundY(x - u, z - v)) + lift + (road ? 0.9 : 0.6);
      return { x, z, u, v, y };
    });
    for (let i = 0; i + 1 < edges.length; i++) {
      const a = edges[i], b = edges[i + 1];
      const put = (e: typeof a, side: number) => strips.push(e.x + e.u * side, e.y, e.z + e.v * side, e.y, 0, 1, 0, ...tone, order(e.x, e.z));
      put(a, 1); put(b, 1); put(a, -1); put(a, -1); put(b, 1); put(b, -1);
    }
  }

  // Trees: position, height, crown radius, order and a shade.
  const trees = new Float32Array(model.trees.length / 4 * 7);
  for (let i = 0, o = 0; i < model.trees.length; i += 4, o += 7) {
    const [x, z, height, crown] = model.trees.slice(i, i + 4);
    trees.set([x, groundY(x, z), z, height, Math.max(1.6, Math.min(6, crown)), order(x, z), ((i * 2654435761) >>> 0) / 2 ** 32], o);
  }

  // Sea, sand, natural ground, lawn, paving, bed, bare soil.
  const palette = [[24, 92, 178], [240, 221, 178], [178, 190, 140], [122, 190, 92], [222, 222, 216], [150, 176, 118], [208, 188, 150]];
  const size = span / cell, colours = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) colours.set([...palette[model.cells.charCodeAt(i) - 48], 255], i * 4);

  return {
    ground, groundIndex, blocks: new Float32Array(blocks), strips: new Float32Array(strips), trees,
    colours, colourSize: size, window: [minX, minZ, span], groundY,
  };
}
