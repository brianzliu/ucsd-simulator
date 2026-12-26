#!/usr/bin/env node
// Moves the two plaza facades of the published Price Center West mesh back behind their terraces.
//
// The campus survey ring follows the ground floor. Photographs show the upper floors standing several metres
// behind it, with a walkable terrace on the ground floor roof. The Blender generator extrudes the ring
// straight up, so run this once after `npm run building-mesh -- publish --building price_center_west`.
// The ground floor, terraces and end walls are built in src/world/priceCenter/plaza.ts.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ID = 'price_center_west', DIR = 'public/building-meshes';
const ORIGIN = [72, 166];
/** Plaza edges in world metres, outdoor side on the plaza, and how far their walls move back. */
export const SETBACKS = [
  { volume: 'west_union', a: [78.62, 175.1], b: [45.36, 176.16], depth: 4.5 },
  { volume: 'north_wing', a: [84.64, 137.26], b: [60.67, 137.45], depth: 3 },
];

const indexFile = path.join(DIR, 'index.json');
const index = JSON.parse(fs.readFileSync(indexFile, 'utf8'));
const asset = index.buildings.find(({ id }) => id === ID);
if (asset.colliders.some(({ id }) => id.endsWith('_setback'))) throw new Error('This mesh is already set back. Publish the generated mesh first.');
const glb = fs.readFileSync(path.join(DIR, asset.file));
const jsonLength = glb.readUInt32LE(12);
const gltf = JSON.parse(glb.subarray(20, 20 + jsonLength));
const bin = 28 + jsonLength;
const reader = (accessor) => {
  const { bufferView, byteOffset = 0, count } = gltf.accessors[accessor];
  const view = gltf.bufferViews[bufferView], start = bin + (view.byteOffset ?? 0) + byteOffset, stride = view.byteStride ?? 12;
  return { count, at: (i) => [0, 4, 8].map((o) => glb.readFloatLE(start + i * stride + o)),
    set: (i, p) => p.forEach((v, k) => glb.writeFloatLE(v, start + i * stride + k * 4)) };
};

for (const { volume, a, b, depth } of SETBACKS) {
  const [ax, az, bx, bz] = [a[0] - ORIGIN[0], a[1] - ORIGIN[1], b[0] - ORIGIN[0], b[1] - ORIGIN[1]];
  const length = Math.hypot(bx - ax, bz - az), dir = [(bx - ax) / length, (bz - az) / length];
  // The volumes lie on the far side of these edges from the plaza at (68, 157).
  const side = Math.sign((68 - a[0]) * -dir[1] + (157 - a[1]) * dir[0]);
  const out = [-dir[1] * side, dir[0] * side];
  let moved = 0;
  for (const mesh of gltf.meshes.filter(({ name }) => name === volume)) for (const primitive of mesh.primitives) {
    const solar = gltf.materials[primitive.material].name === 'Solar panels';
    const position = reader(primitive.attributes.POSITION), normal = reader(primitive.attributes.NORMAL);
    const local = ([x, , z]) => [(x - ax) * dir[0] + (z - az) * dir[1], (x - ax) * out[0] + (z - az) * out[1]];
    if (solar) {
      // Four corners a panel: panels over the lost strip of roof shrink to nothing.
      for (let i = 0; i + 3 < position.count; i += 4) {
        const corners = [0, 1, 2, 3].map((k) => position.at(i + k));
        const inStrip = corners.some((p) => { const [t, o] = local(p); return t > -1 && t < length + 1 && o > -depth - 0.4 && o < 1.5; });
        if (inStrip) for (let k = 0; k < 4; k++) position.set(i + k, corners[0]);
      }
      continue;
    }
    for (let i = 0; i < position.count; i++) {
      const p = position.at(i), n = normal.at(i), [t, o] = local(p);
      if (t < -0.01 || t > length + 0.01 || Math.abs(o) > 1.05) continue;
      const along = Math.abs(n[0] * dir[0] + n[2] * dir[1]);
      if (along > 0.35 && (t < 0.08 || t > length - 0.08)) continue; // walls of the neighbouring edges
      position.set(i, [p[0] - out[0] * depth, p[1], p[2] - out[1] * depth]);
      moved++;
    }
  }
  const box = asset.colliders.find(({ id, cx, cz }) => id.includes(volume) &&
    Math.hypot(cx - (ax + bx) / 2, cz - (az + bz) / 2) < 0.6);
  box.id += '_setback';
  box.cx -= out[0] * depth;
  box.cz -= out[1] * depth;
  console.log(`${volume}: ${moved} vertices and ${box.id} moved ${depth} m`);
}
for (const mesh of gltf.meshes) for (const { attributes } of mesh.primitives) {
  const accessor = gltf.accessors[attributes.POSITION], position = reader(attributes.POSITION);
  const points = Array.from({ length: position.count }, (_, i) => position.at(i));
  accessor.min = [0, 1, 2].map((k) => Math.min(...points.map((p) => p[k])));
  accessor.max = [0, 1, 2].map((k) => Math.max(...points.map((p) => p[k])));
}
let text = Buffer.from(JSON.stringify(gltf));
text = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, 0x20)]);
const head = Buffer.alloc(20);
glb.copy(head, 0, 0, 20);
head.writeUInt32LE(20 + text.length + glb.length - 20 - jsonLength, 8);
head.writeUInt32LE(text.length, 12);
const result = Buffer.concat([head, text, glb.subarray(20 + jsonLength)]);
const file = `${ID}-${createHash('sha256').update(result).digest('hex').slice(0, 16)}.glb`;
fs.writeFileSync(path.join(DIR, file), result);
fs.rmSync(path.join(DIR, asset.file));
asset.file = file;
fs.writeFileSync(indexFile, JSON.stringify(index, null, 2) + '\n');
console.log(file);
