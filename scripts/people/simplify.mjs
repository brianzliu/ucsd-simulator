// `extra` lists weights for attributes after the normal and UV.
// Reads {positions, attributes, parts:[{start,count,ratios}]} as raw files and writes index lists per level.
// Usage: node simplify.mjs <meshoptimizer folder> <job.json>
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [lib, jobFile] = process.argv.slice(2);
const { MeshoptSimplifier } = await import(pathToFileURL(path.join(lib, 'index.js')));
await MeshoptSimplifier.ready;
const job = JSON.parse(fs.readFileSync(jobFile, 'utf8'));
const read = (file, Type) => {
  const b = fs.readFileSync(file);
  return new Type(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
for (const mesh of job.meshes) {
  const positions = read(mesh.positions, Float32Array);
  const attributes = read(mesh.attributes, Float32Array);
  const indices = read(mesh.indices, Uint32Array);
  const weights = [0.25, 0.25, 0.25, 0.6, 0.6, ...(mesh.extra ?? [])];
  const levels = mesh.levels.map((parts) => {
    const out = [];
    for (const { start, count, target, error } of parts) {
      const source = indices.slice(start, start + count);
      if (target >= count) { out.push(source); continue; }
      const goal = Math.max(0, Math.floor(target / 3) * 3);
      if (!goal) continue;
      const [list] = MeshoptSimplifier.simplifyWithAttributes(
        source, positions, 3, attributes, weights.length, weights, null, goal, error, ['Prune', 'ErrorAbsolute']);
      out.push(list);
    }
    const total = new Uint32Array(out.reduce((n, l) => n + l.length, 0));
    let at = 0;
    for (const l of out) { total.set(l, at); at += l.length; }
    return total;
  });
  fs.writeFileSync(mesh.out, Buffer.concat(levels.map((l) => Buffer.from(l.buffer))));
  fs.writeFileSync(mesh.out + '.json', JSON.stringify(levels.map((l) => l.length)));
}
