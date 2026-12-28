/** Two things to play with: a Galton board, where falling balls draw a bell curve, and a screen that sorts points into groups. */
import * as THREE from 'three';
import { markRedrawn } from '../../engine/canvasRelease';
import { seededRandom } from '../../game/people/wardrobe';
import { canvas, plain, poster } from '../finishes';
import type { Room } from '../room';
import type { Kit } from './kit';
import { bell, SANS } from './screens';

/** The key works 4.5 m up and down, so the exhibits are placed a metre under the floor to keep them out of reach of the gallery. */
const BELOW = -1;
const ROWS = 12, BINS = ROWS + 1, PITCH = 0.1, BALL = 0.046, COUNT = 180, FLOOR = 0.62, FIRST = 1.52, STEP = 0.062, SPOUT = 2.42;

/** Stands against a wall at (x, z) and faces `yaw`. */
export function galton(room: Room, kit: Kit, x: number, z: number, yaw: number): void {
  const c = Math.cos(yaw), s = Math.sin(yaw), wide = BINS * PITCH + 0.12, at = (u: number, v: number): [number, number] => [x + u * c + v * s, z - u * s + v * c];
  const put = (m: THREE.Material, u: number, y: number, v: number, w: number, h: number, d: number, shadow = false): void => { const [px, pz] = at(u, v); room.block(m, px, y, pz, yaw, w, h, d, false, shadow); };
  put(kit.wood, 0, 0, 0.14, wide + 0.12, FLOOR - 0.06, 0.4, true); put(kit.coal, 0, FLOOR - 0.06, 0.14, wide + 0.12, 0.06, 0.4); put(kit.coal, 0, 2.6, 0.12, wide + 0.12, 0.12, 0.34);
  for (const side of [-1, 1]) put(kit.coal, side * (wide / 2 + 0.03), FLOOR, 0.12, 0.06, 2, 0.34);
  put(kit.lamp, 0, 2.58, 0.2, wide - 0.2, 0.02, 0.05); put(kit.clear, 0, FLOOR, 0.26, wide, 1.98, 0.012);
  const [mx, mz] = at(0, 0.14); room.solidAt(mx, 0, mz, yaw, wide + 0.12, 2.72, 0.42);
  // The curve the balls should follow is painted on the back.
  kit.hang(poster(700, 990, (ink, w, h) => {
    ink.fillStyle = '#23405e'; ink.fillRect(0, 0, w, h); ink.strokeStyle = '#e3be74'; ink.lineWidth = 6; ink.beginPath();
    const px = w / wide; for (let i = 0; i <= 60; i++) { const u = (i / 60 - 0.5) * BINS * PITCH, k = u / PITCH; ink.lineTo(w / 2 + u * px, h - (0.86 * Math.exp(-(k * k) / 6)) * px); } ink.stroke();
    ink.fillStyle = '#f3f0e8'; ink.font = `600 36px ${SANS}`; ['Every ball', 'takes a guess.'].forEach((row, i) => ink.fillText(row, 34, 250 + i * 42)); ink.textAlign = 'right'; ['Together', 'they know.'].forEach((row, i) => ink.fillText(row, w - 34, 250 + i * 42));
  }), ...((): [number, number, number] => { const [px, pz] = at(0, 0.015); return [px, FLOOR + 0.99, pz]; })(), yaw, wide, 1.98, false);
  for (let i = 0; i <= BINS; i++) put(kit.white, (i - BINS / 2) * PITCH, FLOOR, 0.1, 0.008, 0.84, 0.12);
  for (let r = 0; r < ROWS; r++) for (let k = 0; k <= r; k++) { const [a, b] = [at((k - r / 2) * PITCH, 0.03), at((k - r / 2) * PITCH, 0.16)], y = FIRST + (ROWS - 1 - r) * STEP + 0.01; room.bar(kit.steel, [a[0], y, a[1]], [b[0], y, b[1]], 0.018, false, false); }
  for (const side of [-1, 1]) { const [a, b] = [at(side * 0.32, 0.1), at(side * 0.045, 0.1)]; room.bar(kit.steel, [a[0], 2.58, a[1]], [b[0], SPOUT - 0.08, b[1]], 0.03, true, false); }

  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(BALL / 2, 10, 7), plain(0xffffff, 0.35), COUNT), turn = new THREE.Matrix4(), bins = new Int8Array(COUNT), turns = new Uint16Array(COUNT), level = new Uint8Array(COUNT), gold = new THREE.Color(0xc99c42), teal = new THREE.Color(0x6db3b0);
  balls.castShadow = false; balls.frustumCulled = false; room.group.add(balls);
  const place = (i: number, u: number, y: number, v = 0.1): void => { const [px, pz] = at(u, v); balls.setMatrixAt(i, turn.makeTranslation(px, y, pz)); };
  const random = seededRandom('galton'), GAP = 0.045, FALL = 0.13;
  const deal = (): void => {
    const filled = new Uint8Array(BINS);
    for (let i = 0; i < COUNT; i++) { let way = 0; for (let r = 0; r < ROWS; r++) if (random() < 0.5) way |= 1 << r; turns[i] = way; bins[i] = 0; for (let r = 0; r < ROWS; r++) bins[i] += way >> r & 1; level[i] = filled[bins[i]]++; balls.setColorAt(i, i % 7 ? teal : gold); }
    if (balls.instanceColor) balls.instanceColor.needsUpdate = true;
  };
  /** Where a ball comes to lie, two side by side in every bin. */
  const rest = (i: number): [number, number] => [(bins[i] - (BINS - 1) / 2) * PITCH + (level[i] % 2 ? 1 : -1) * BALL * 0.49, FLOOR + BALL / 2 + Math.floor(level[i] / 2) * BALL * 0.98 + (level[i] % 2) * 0.006];
  const show = (time: number): boolean => {
    let busy = false;
    for (let i = 0; i < COUNT; i++) {
      const t = time - i * GAP, [u, y] = rest(i);
      if (t >= FALL * (ROWS + 2.5)) { place(i, u, y); continue; }
      busy = true;
      if (t < 0) { const wait = Math.floor(-t / GAP); place(i, (wait % 7 - 3) * BALL * Math.min(1, 0.2 + wait / 40), SPOUT + 0.0 + Math.floor(wait / 7) * 0.0075); continue; }
      const step = t / FALL, r = Math.floor(step), k = step - r;
      if (r === 0) { place(i, 0, SPOUT + (FIRST + (ROWS - 1) * STEP + 0.04 - SPOUT) * k * k); continue; }
      const row = r - 1;
      if (row < ROWS) { let right = 0; for (let q = 0; q < row; q++) right += turns[i] >> q & 1; const from = (right - row / 2) * PITCH, to = from + (turns[i] >> row & 1 ? 0.5 : -0.5) * PITCH, high = FIRST + (ROWS - 1 - row) * STEP + 0.04; place(i, from + (to - from) * k, high - STEP * k + 0.03 * Math.sin(k * Math.PI)); }
      else { const q = Math.min(1, (step - 1 - ROWS) / 1.5), from = FIRST - STEP + 0.04; place(i, u, from + (y - from) * q * q); }
    }
    balls.instanceMatrix.needsUpdate = true;
    return busy;
  };
  deal(); show(1e6);
  let run = -1;
  const [ux, uz] = at(0, 1.2);
  room.spot('Drop the balls', ux, BELOW, uz, () => { deal(); run = 0; });
  room.moving.push((dt) => { if (run >= 0 && !show(run += Math.min(dt, 0.05))) run = -1; });
}

const COLOURS = ['#6db3b0', '#dcb35c', '#d0705a', '#8fa9d0'] as const, LIMIT = 9;
/** Screen on a wall. Each press makes new points; then the middles and the groups settle, one step at a time. */
export function clusters(room: Room, kit: Kit, x: number, y: number, z: number, yaw: number, w: number): void {
  const random = seededRandom('clusters');
  let points: { x: number; y: number; group: number }[] = [], middles: { x: number; y: number }[] = [], step = 0, wait = 0, running = false, page: CanvasRenderingContext2D | null = null;
  const fresh = (): void => {
    const true_ = COLOURS.map((_, i) => ({ x: 0.2 + (i % 2) * 0.5 + random() * 0.14, y: 0.22 + (i >> 1) * 0.42 + random() * 0.14 }));
    points = Array.from({ length: 220 }, (_, i) => { const m = true_[i % 4]; return { x: m.x + bell(random) * 0.055, y: m.y + bell(random) * 0.075, group: -1 }; });
    middles = COLOURS.map(() => ({ x: 0.15 + random() * 0.7, y: 0.15 + random() * 0.7 })); step = 0;
  };
  const assign = (): number => { let moved = 0; for (const p of points) { let best = 0, least = 9; middles.forEach((m, i) => { const d = Math.hypot(m.x - p.x, (m.y - p.y) * 0.56); if (d < least) { least = d; best = i; } }); if (p.group !== best) { p.group = best; moved++; } } return moved; };
  const draw = (done: boolean): void => {
    if (!page) return;
    const ink = page, W = ink.canvas.width, H = ink.canvas.height;
    ink.fillStyle = '#14212f'; ink.fillRect(0, 0, W, H); ink.strokeStyle = 'rgba(160,190,205,.12)'; ink.lineWidth = 1; for (let i = 1; i < 16; i++) { ink.beginPath(); ink.moveTo(i * W / 16, 0); ink.lineTo(i * W / 16, H); ink.moveTo(0, i * W / 16); ink.lineTo(W, i * W / 16); ink.stroke(); }
    for (const p of points) { const m = middles[p.group]; if (m) { ink.strokeStyle = COLOURS[p.group]; ink.globalAlpha = 0.16; ink.beginPath(); ink.moveTo(p.x * W, p.y * H); ink.lineTo(m.x * W, m.y * H); ink.stroke(); ink.globalAlpha = 1; } ink.fillStyle = COLOURS[p.group] ?? '#aab6be'; ink.beginPath(); ink.arc(p.x * W, p.y * H, 7, 0, 7); ink.fill(); }
    middles.forEach((m, i) => { ink.fillStyle = COLOURS[i]; ink.strokeStyle = '#ffffff'; ink.lineWidth = 5; ink.beginPath(); ink.arc(m.x * W, m.y * H, 17, 0, 7); ink.fill(); ink.stroke(); });
    ink.fillStyle = '#f3f0e8'; ink.font = `700 40px ${SANS}`; ink.fillText('Four groups, no labels', 36, 62); ink.font = `28px ${SANS}`; ink.fillStyle = '#9ccaca'; ink.fillText(done ? `Settled in ${step} steps. Is it right? Try again.` : step ? `Step ${step}: join the nearest middle, move the middle` : 'Grey points, four guesses', 36, H - 34);
  };
  const map = canvas(1024, 576, (ink) => { page = ink; fresh(); while (assign() && step < LIMIT) { move(); step++; } draw(true); });
  function move(): void { middles.forEach((m, i) => { const mine = points.filter(({ group }) => group === i); if (mine.length) { m.x = mine.reduce((sum, p) => sum + p.x, 0) / mine.length; m.y = mine.reduce((sum, p) => sum + p.y, 0) / mine.length; } }); }
  markRedrawn(map);
  kit.hang(plain(0x000000, 0.4, { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.85 }), x, y, z, yaw, w, w * 9 / 16);
  room.spot('Sort new points into groups', x + Math.sin(yaw) * 1.4, BELOW, z + Math.cos(yaw) * 1.4, () => { fresh(); running = true; wait = 1.1; draw(false); map.needsUpdate = true; });
  room.moving.push((dt) => {
    if (!running || (wait -= dt) > 0) return;
    wait = 0.75;
    const done = !assign() || step >= LIMIT;
    if (!done) { step++; draw(false); move(); } else { draw(true); running = false; }
    map.needsUpdate = true;
  });
}
