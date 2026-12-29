/** Papered walls over white panelling, windows with curtains, the pitched ceiling and the oak floor. */
import * as THREE from 'three';
import { boards, canvas, glass, metal, metric, plain } from '../finishes';
import type { Room } from '../room';
import type { Frame } from './frame';
import { HALF, OPENINGS, THICK, houseToWorld, onWall, type Opening } from './house';

const W = HALF.w - THICK, L = HALF.l - THICK, EAVES = 3.35, FLAT = 4.5, INNER = 1.12, DADO = 1.22;

const sprigs = (): THREE.MeshStandardMaterial => metric(plain(0xffffff, 0.95, { map: canvas(256, 256, (c, w, h) => {
  c.fillStyle = '#c9ccb4'; c.fillRect(0, 0, w, h); c.fillStyle = '#d6d8c4'; for (let i = 0; i < 4; i++) c.fillRect(i * w / 4, 0, w / 8, h);
  for (const [x, y] of [[32, 60], [96, 188], [160, 60], [224, 188]]) { c.strokeStyle = '#8f9c7e'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y + 26); c.quadraticCurveTo(x - 6, y + 8, x, y - 6); c.stroke(); for (const [dx, dy, r, k] of [[-9, 12, 5, '#8f9c7e'], [8, 6, 5, '#8f9c7e'], [0, -9, 7, '#b98a7c'], [-7, -3, 4, '#c9a595'], [7, -4, 4, '#c9a595']] as const) { c.fillStyle = k; c.beginPath(); c.arc(x + dx, y + dy, r, 0, 7); c.fill(); } }
}, true) }), 0.42);

/** Cloth with folds, 1 m wide and high, hung from its top edge. */
function cloth(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 1, 24, 6).translate(0, -0.5, 0), at = g.getAttribute('position');
  for (let i = 0; i < at.count; i++) { const x = at.getX(i), y = at.getY(i), tie = 1 - 0.42 * Math.exp(-(((y + 0.62) / 0.16) ** 2)); at.setXYZ(i, -0.5 + (x + 0.5) * tie, y, Math.sin(x * 34) * 0.035); }
  g.computeVertexNormals();
  return g;
}

export function buildWalls(room: Room, house: Frame, floor: Frame): void {
  const paper = sprigs(), white = plain(0xe8e4d8, 0.6), cream = plain(0xeae5d8, 0.95, { emissive: 0xeae0cc, emissiveIntensity: 0.12 }), oak = boards(0x9c7a55, 0.11), beam = plain(0xd9d2c0, 0.7), curtain = plain(0xe6dfce, 0.95, { side: THREE.DoubleSide }), brass = metal(0xa98848, 0.4), pane = glass(0xdfe9ea, 0.1);
  floor.box(oak, -3.05, 3.05, -0.12, 0, -3.75, 3.75);
  const west = new THREE.Vector3(...houseToWorld([-3.7, 2.1, 3.4])), garden = new THREE.Vector3(...houseToWorld([1.6, 2.1, -4.3]));
  const outlook = { west: room.outlook(west.x, west.y, west.z), garden: room.outlook(garden.x, garden.y, garden.z) }, folds = cloth(), o = new THREE.Object3D();

  /** A box on a wall: along it, up, and `deep` from the inner face outwards. */
  const lay = (side: Opening['side'], m: THREE.Material, u0: number, u1: number, y0: number, y1: number, d0: number, d1: number, shadow = false): void => {
    if (u1 - u0 < 0.002 || y1 - y0 < 0.002) return;
    if (side === 'north') house.box(m, u0, u1, y0, y1, -L - d1, -L - d0, shadow); else if (side === 'south') house.box(m, u0, u1, y0, y1, L + d0, L + d1, shadow);
    else if (side === 'west') house.box(m, -W - d1, -W - d0, y0, y1, u0, u1, shadow); else house.box(m, W + d0, W + d1, y0, y1, u0, u1, shadow);
  };
  for (const side of ['north', 'south', 'west', 'east'] as const) {
    const end = side === 'north' || side === 'south' ? HALF.w : HALF.l, holes = OPENINGS.filter((h) => h.side === side).sort((a, b) => a.at - b.at);
    const fill = (u0: number, u1: number, y0: number, y1: number): void => { lay(side, white, u0, u1, y0, Math.min(y1, DADO), 0, 0.12); lay(side, paper, u0, u1, Math.max(y0, DADO), y1, 0, 0.12); };
    let u = -end;
    for (const { at, half, y0, y1 } of holes) { fill(u, at - half, -0.2, EAVES + 0.05); fill(at - half, at + half, -0.2, y0); fill(at - half, at + half, y1, EAVES + 0.05); u = at + half; }
    fill(u, end, -0.2, EAVES + 0.05);
    // Panels under the rail, which follow the walls and not the floor.
    const solid = side === 'north' ? [[-end, OPENINGS.find((h) => h.door)!.at - 0.6], [-0.5, end]] : [[-end, end]];
    for (const [a, b] of solid) {
      lay(side, white, a, b, DADO, DADO + 0.05, -0.045, 0, true); const n = Math.max(1, Math.round((b - a) / 0.62));
      for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n; lay(side, white, x - 0.045, x + 0.045, 0, DADO, -0.016, 0); } lay(side, white, a, b, DADO - 0.1, DADO, -0.016, 0);
    }
    lay(side, white, -end, end, EAVES - 0.1, EAVES + 0.02, -0.06, 0);
    for (const h of holes) {
      const { at, half, y0, y1, door } = h, a = at - half, b = at + half;
      for (const [p, q] of [[a - 0.09, a], [b, b + 0.09]]) lay(side, white, p, q, door ? 0 : y0 - 0.02, y1 + 0.1, -0.03, 0.14, true);
      lay(side, white, a - 0.12, b + 0.12, y1, y1 + 0.11, -0.04, 0.14, true); if (!door) lay(side, white, a - 0.14, b + 0.14, y0 - 0.05, y0, -0.1, 0.14, true);
      const glazed = (y2: number, y3: number, a2: number, b2: number): void => { const [x, , z] = onWall(h, (a2 + b2) / 2, 0, -0.05), mesh = new THREE.Mesh(new THREE.PlaneGeometry(b2 - a2, y3 - y2), side === 'west' || side === 'south' ? outlook.west : outlook.garden); mesh.position.set(x, (y2 + y3) / 2, z); mesh.rotation.y = side === 'north' ? 0 : side === 'south' ? Math.PI : side === 'west' ? Math.PI / 2 : -Math.PI / 2; house.group.add(mesh); };
      if (door) {
        // A panelled door, its upper half in four panes.
        lay(side, white, a, b, y0 - 0.1, y0 + 1.16, 0.05, 0.1); for (const [p, q] of [[a, a + 0.11], [b - 0.11, b], [at - 0.03, at + 0.03]]) lay(side, white, p, q, y0 + 1.16, y1, 0.05, 0.1); for (const y of [y0 + 1.16, (y0 + 1.16 + y1) / 2 - 0.04, y1 - 0.12]) lay(side, white, a, b, y, y + 0.1, 0.05, 0.1);
        for (const s of [-1, 1]) for (const [y2, y3] of [[y0 + 0.2, y0 + 0.56], [y0 + 0.66, y0 + 1.04]]) lay(side, cream, at + s * 0.21 - 0.14, at + s * 0.21 + 0.14, y2, y3, 0.035, 0.05); lay(side, brass, b - 0.09, b - 0.04, y0 + 0.92, y0 + 0.97, -0.03, 0.05); glazed(y0 + 1.16, y1, a, b);
      } else {
        const mid = (y0 + y1) / 2; for (const [p, q] of [[a, a + 0.045], [b - 0.045, b]]) lay(side, white, p, q, y0, y1, 0.05, 0.1); for (const [y2, t] of [[y0, 0.06], [mid - 0.025, 0.05], [y1 - 0.05, 0.05]]) lay(side, white, a, b, y2, y2 + t, 0.04, 0.1);
        lay(side, white, at - 0.012, at + 0.012, y0, y1, 0.07, 0.095); for (const y of [(y0 + mid) / 2, (mid + y1) / 2]) lay(side, white, a, b, y - 0.012, y + 0.012, 0.07, 0.095); glazed(y0, y1, a, b); lay(side, pane, a, b, y0, y1, 0.084, 0.086);
        // Curtains tied back, on a brass rod.
        lay(side, brass, a - 0.26, b + 0.26, y1 + 0.13, y1 + 0.155, -0.12, -0.095);
        for (const s of [-1, 1]) { const [x, , z] = onWall(h, at + s * (half + 0.16), 0, -THICK - 0.1); o.position.set(x, y1 + 0.13, z); o.rotation.set(0, side === 'north' ? 0 : side === 'south' ? Math.PI : side === 'west' ? Math.PI / 2 : -Math.PI / 2, 0); const flip = (side === 'north' || side === 'east' ? s : -s) < 0; o.scale.set(flip ? 0.44 : -0.44, 1.62, 1); o.updateMatrix(); house.put(folds, curtain, o.matrix); }
      }
    }
  }
  // Ceiling: pitched like the roof, flat at the top, with two tie beams. Gables close the ends.
  const slope = Math.atan2(FLAT - EAVES, W - INNER), run = Math.hypot(FLAT - EAVES, W - INNER) + 0.12;
  for (const s of [-1, 1]) house.slab(cream, s * ((W + INNER) / 2 + 0.03), (EAVES + FLAT) / 2 + 0.05, 0, run, 0.08, L * 2 + 0.2, [0, 0, -s * slope]);
  house.box(cream, -INNER - 0.05, INNER + 0.05, FLAT, FLAT + 0.1, -L - 0.1, L + 0.1);
  for (const z of [-1.75, 1.75]) house.box(beam, -W, W, EAVES - 0.02, EAVES + 0.13, z - 0.06, z + 0.06, true);
  const gable = new THREE.Shape([[-W - 0.05, EAVES - 0.08], [W + 0.05, EAVES - 0.08], [W + 0.05, EAVES + 0.03], [INNER, FLAT + 0.02], [-INNER, FLAT + 0.02], [-W - 0.05, EAVES + 0.03]].map(([x, y]) => new THREE.Vector2(x, y)));
  for (const s of [-1, 1]) { const mesh = new THREE.Mesh(new THREE.ShapeGeometry(gable), paper); mesh.position.z = s * (L + 0.005); if (s > 0) mesh.rotation.y = Math.PI; mesh.receiveShadow = true; house.group.add(mesh); }

  // What stops the player: upright walls where the leaning ones stand at chest height.
  const at = (x: number, z: number): THREE.Vector3 => house.toRoom(x, 1.6, z), e = at(W, 0), w = at(-W, 0), n = at(0, -L), t = at(0, L);
  room.solid(e.x, e.x + 0.6, -1, 4.5, -5, 5); room.solid(w.x - 0.6, w.x, -1, 4.5, -5, 5); room.solid(-4, 4, -1, 4.5, n.z - 0.6, n.z); room.solid(-4, 4, -1, 4.5, t.z, t.z + 0.6);
}
