#!/usr/bin/env node
/**
 * Flush Price Center East's facade slot plates.
 *
 * The dark window slots are authored as trim-strip boxes 0.12-0.14 m deep sitting on the wall
 * plane, so half their depth stands proud and casts a shadow detached from the facade. The
 * vision judge reads that as floating plates. Thin them to a near-decal and push them a few
 * centimetres toward the building centre so they read as recessed glazing.
 *
 * Usage: node scripts/flush_price_east_panels.mjs --proposal <in.json> --out <out.json>
 */
import fs from 'node:fs';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, token, index, all) => {
    if (token.startsWith('--')) pairs.push([token.slice(2), all[index + 1]]);
    return pairs;
  }, []),
);
if (!args.proposal || !args.out) throw new Error('Pass --proposal <in.json> --out <out.json>');

const proposal = JSON.parse(fs.readFileSync(args.proposal, 'utf8'));
const recipe = proposal.recipe ?? proposal;
const THICKNESS = Number(args.thickness ?? 0.03);
const INSET = Number(args.inset ?? 0.06);

const isSlot = (part) =>
  part.asset === 'trim-strip' &&
  part.material === 'steel-dark' &&
  /slot|pane|plate|window/i.test(part.id);

let changed = 0;
for (const part of recipe.parts) {
  if (!isSlot(part)) continue;
  const [x, , z] = part.position;
  // Face normal of the strip, then point it at the building centre so the plate sinks inward.
  const yaw = ((part.yaw ?? 0) * Math.PI) / 180;
  const nx = Math.sin(yaw);
  const nz = Math.cos(yaw);
  const towardCentre = -(x * nx + z * nz) >= 0 ? 1 : -1;
  part.position[0] = +(x + INSET * nx * towardCentre).toFixed(3);
  part.position[2] = +(z + INSET * nz * towardCentre).toFixed(3);
  part.size[2] = THICKNESS;
  changed += 1;
}

fs.writeFileSync(args.out, JSON.stringify(proposal, null, 2));
console.log(`Flushed ${changed} facade slot plates to ${THICKNESS} m, inset ${INSET} m.`);
console.log(`Total parts ${recipe.parts.length}.`);
