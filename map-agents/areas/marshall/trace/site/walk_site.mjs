// Walks every stair of marshallSite.json up and down (centre and near both sides) and the routes across the site,
// with the player's physics. usage: node map-agents/areas/marshall/trace/site/walk_site.mjs [out.json]
import fs from 'node:fs';
import { openWorldSession } from '../../../../../scripts/world_live.mjs';

const read = (name) => JSON.parse(fs.readFileSync(new URL(`../../../../../src/world/${name}`, import.meta.url)));
const site = read('marshallSite.json');
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const along = (line, t) => { const k = Math.min(line.length - 2, Math.floor(t * (line.length - 1))); return mix(line[k], line[k + 1], t * (line.length - 1) - k); };
const tests = [];
for (const { id, top, low, y, mid } of site.flights) {
  for (const t of mid ? [0.25, 0.75] : [0.5, 0.25, 0.75]) { // not into a middle rail
    const a = along(top, t), b = along(low, t), run = Math.hypot(b[0] - a[0], b[1] - a[1]), out = (id.startsWith('green_seating') ? 0.2 : 0.9) / run;
    const points = [[...mix(a, b, -out)], [...mix(a, b, 1 + out)]].map(([x, z], i) => [x, y[i] + 0.06, z]);
    tests.push({ id: `${id}@${t} down`, points }, { id: `${id}@${t} up`, points: [...points].reverse() });
  }
}
// Whole ways: Ridge Walk to the plaza, the walk in front of Goody's, the terrace over the shop and down its south stair.
const deck = [[-284, -131.5], [-271, -131.5], [-257, -129.4], [-247, -127], [-240, -125.2], [-234, -123.4], [-225, -121.5], [-214, -119.4], [-209.3, -118.6]];
const ways = {
  'ridge walk to plaza': [[-284, -141], [-276, -140], [-270.4, -140.45], [-268.8, -140.9], [-265.2, -141.2], [-263.5, -140.55], [-260.65, -139.45], [-258.85, -138.6], [-255.4, -138.9], [-253.3, -138.9], [-246, -136.4], [-236, -132.8]],
  'garden diagonal': [[-284.5, -182.4], [-276, -182], [-269.9, -177.5], [-269.4, -176.35], [-268.7, -174.2], [-266.6, -168.8], [-265.9, -166.9], [-263.8, -161.1], [-263.2, -160], [-260.3, -154.2], [-258.8, -153.1], [-252.5, -147.2]],
  'goodys walk and grand stair': [...deck, [-204.2, -116.0], [-203.1, -115.5], [-198.2, -112.8], [-195, -113.5]],
  'under the south-east deck': [[-151.5, 13, -66.7], [-154.6, 13, -68.4], [-157.6, 14.5, -70.1], [-160, 14.6, -69.4], [-160.6, 14.9, -67.8], [-162.9, 17.8, -63.5], [-163.4, 17.8, -62.6], [-165.1, 17.8, -63.6], [-162.1, 20.8, -69.2], [-160.5, 20.8, -71.5]],
  'terrace loop': [[-282, 20.8, -129.5], [-274.4, 20.8, -128.6], [-274.1, 23.9, -121.5], [-273.3, 26.8, -115.2], [-271.3, 26.8, -113], [-270.8, 26.8, -95], [-271, 26.8, -84], [-273.5, 26.8, -70], [-274.7, 26.8, -63.2], [-273.95, 26.8, -62], [-269.2, 23.95, -59.3], [-270.2, 23.95, -58.0], [-276.3, 20.4, -61.5]],
};
for (const [id, points] of Object.entries(ways)) tests.push({ id: `${id} >`, points }, { id: `${id} <`, points: [...points].reverse() });

const session = await openWorldSession(), failures = [], results = [];
try {
  for (const { id, points } of tests) {
    const result = await session.request({ op: 'walk', points }).catch((error) => ({ error: String(error) }));
    results.push({ id, result });
    if (result.reached) continue;
    const at = result.position, close = at && await session.request({ op: 'probe', x: at.x, z: at.z, ceiling: at.y + 1.8 });
    failures.push({ id, result: `${JSON.stringify(result).slice(0, 240)} beside ${close?.nearby.filter((n) => n.distance < 0.7 && n.cy + n.halfH > at.y + 0.1 && n.cy - n.halfH < at.y + 1.8).map((n) => n.id).join(', ')}` });
  }
} finally { await session.close(); }
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(results, null, 1));
console.log(`${tests.length - failures.length} of ${tests.length} walks reached their end`);
for (const { id, result } of failures) console.log(id, result);
process.exitCode = failures.length ? 1 : 0;
