/** Live arrival boards: one on a post at every bus stop, and the screens that hang over the trolley platforms. */
import { markRedrawn } from '../../engine/canvasRelease';
import * as THREE from 'three';
import type { ColliderBox, WorldCoord } from '../../types/world';
import { roadNetwork } from '../../world/roadNetwork';
import { NEXT_TRAIN_SCREENS } from '../../world/trolleyStation';
import { sampleWalkingGround } from '../../world/walkingGround';
import { Mold } from './coachwork';
import type { Line, Stop } from './lines';

/** Boards nearer than this are lit and kept up to date. */
const READ_METERS = 75;
const REFRESH_SECONDS = 1;
const ROWS = 4;
const WIDE = 448;
const TALL = 280;

export interface Arrival { line: Line; seconds: number }

/** The same wording on the boards and in the prompt at the stop. */
export function minutesText(seconds: number): string {
  return seconds < 4 ? 'Now' : seconds < 40 ? 'Arriving' : `${Math.max(1, Math.round(seconds / 60))} min`;
}

interface Board {
  heading: string;
  /** What calls here. */
  calls: Array<{ line: Line; stop: Stop }>;
  at: THREE.Vector3;
  screens: THREE.Mesh[];
  shown: string;
  canvas: HTMLCanvasElement | null;
  texture: THREE.CanvasTexture | null;
}

const fits = (ctx: CanvasRenderingContext2D, text: string, width: number): string => {
  if (ctx.measureText(text).width <= width) return text;
  let cut = text;
  while (cut.length > 4 && ctx.measureText(`${cut}…`).width > width) cut = cut.slice(0, -1).trimEnd();
  return `${cut}…`;
};

export class ArrivalBoards {
  readonly group = new THREE.Group();
  private readonly boards: Board[] = [];
  private readonly dark = new THREE.MeshBasicMaterial({ color: 0x0d1626 });
  private wait = 0;

  constructor(lines: readonly Line[], colliders: readonly ColliderBox[]) {
    this.group.name = 'arrival_boards';
    this.hang(lines);
    this.plant(lines.filter(({ kind }) => kind === 'bus'), colliders);
  }

  private hang(lines: readonly Line[]): void {
    const shared = new Map<string, Board>();
    for (const { station, north, x, y, z, yaw, width, height } of NEXT_TRAIN_SCREENS) {
      const line = lines.find(({ id }) => id === (north ? 'blue_line_north' : 'blue_line_south'));
      const stop = line?.stops.find((halt) => Math.hypot(halt.x - station.x, halt.z - station.z) < 40);
      if (!line || !stop) continue;
      const key = `${line.id} ${stop.name}`;
      let board = shared.get(key);
      if (!board) {
        shared.set(key, board = { heading: line.title, calls: [{ line, stop }], at: new THREE.Vector3(stop.x, stop.y, stop.z), screens: [], shown: '', canvas: null, texture: null });
        this.boards.push(board);
      }
      this.mount(board, width, height, x, y, z, yaw);
    }
  }

  private plant(lines: readonly Line[], colliders: readonly ColliderBox[]): void {
    const posts = new Mold(), roads = roadNetwork();
    for (const line of lines) for (const stop of line.stops) {
      const near = this.boards.find(({ calls, at }) => calls[0].line.kind === 'bus' && Math.hypot(at.x - stop.x, at.z - stop.z) < 22 && calls.every((call) => {
        const a = line.sample(stop.at), b = call.line.sample(call.stop.at);
        return a.tx * b.tx + a.tz * b.tz > 0.7 && call.line !== line;
      }));
      if (near) { near.calls.push({ line, stop }); continue; }
      const spot = this.spot(line, stop, colliders, roads);
      const { tx, tz } = line.sample(stop.at), yaw = Math.atan2(tx, tz), at = new THREE.Vector3(spot.x, sampleWalkingGround(spot.x, spot.z), spot.z);
      const board: Board = { heading: stop.name, calls: [{ line, stop }], at, screens: [], shown: '', canvas: null, texture: null };
      posts.frame = new THREE.Matrix4().makeRotationY(yaw).setPosition(at);
      // The post stands at the kerb side of the panel, clear of a bus mirror.
      posts.box(0.09, 2.95, 0.09, -0.5, 1.3, 0, 0x26313f);
      posts.soft(1.16, 0.78, 0.13, 0, 2.38, 0, 0x16294a, 0, 0.03);
      posts.box(1.16, 0.07, 0.135, 0, 2.02, 0, 0x2d7ff0);
      for (const way of [0, Math.PI]) {
        const out = way ? -0.071 : 0.071;
        this.mount(board, 1.06, 1.06 * TALL / WIDE, at.x + Math.sin(yaw) * out, at.y + 2.4, at.z + Math.cos(yaw) * out, yaw + way);
      }
      this.boards.push(board);
    }
    posts.frame = null;
    const geometry = posts.build();
    if (!geometry) return;
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.2 }));
    mesh.castShadow = true;
    mesh.name = 'arrival_board_posts';
    this.group.add(mesh);
  }

  /** The first free place beside the front door: off every road and clear of walls, trees and shelters. */
  private spot(line: Line, stop: Stop, colliders: readonly ColliderBox[], roads: ReturnType<typeof roadNetwork>): { x: number; z: number } {
    const close = colliders.filter(({ cx, cz, halfW, halfD }) => Math.hypot(cx - stop.x, cz - stop.z) < 26 + Math.hypot(halfW, halfD));
    const place = (along: number, aside: number) => {
      const { x, z, tx, tz } = line.sample(stop.at + along);
      return { x: x - tz * aside, z: z + tx * aside };
    };
    for (const aside of [2.9, 3.3, 3.8, 4.4, 5.2, 6, 6.8]) for (const along of [7.2, 8.4, 9.6, 10.8, 2.6, 1.4, 0.2, 12, 14, -4]) {
      const { x, z } = place(along, aside), y = sampleWalkingGround(x, z);
      if (Math.abs(y - stop.y) > 0.9) continue;
      if (roads?.near(x, z, 16).some(({ road, distance }) => distance < road.half + 0.55)) continue;
      const blocked = close.some(({ cx, cy, cz, halfW, halfH, halfD, rotY }) => {
        if (cy + halfH < y + 0.35 || cy - halfH > y + 2.9) return false;
        const dx = x - cx, dz = z - cz, cos = Math.cos(rotY), sin = Math.sin(rotY);
        return Math.abs(dx * cos - dz * sin) < halfW + 0.75 && Math.abs(dx * sin + dz * cos) < halfD + 0.75;
      });
      if (!blocked) return { x, z };
    }
    return place(8.4, 3.3);
  }

  private mount(board: Board, width: number, height: number, x: number, y: number, z: number, yaw: number): void {
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(width, height), this.dark);
    screen.position.set(x, y, z);
    screen.rotation.y = yaw;
    screen.name = 'arrival_board_screen';
    board.screens.push(screen);
    this.group.add(screen);
  }

  /** Call every frame. `arrivals` lists what is due at a stop, soonest first. */
  update(dt: number, player: WorldCoord | undefined, arrivals: (line: Line, stop: Stop) => Arrival[]): void {
    this.wait -= dt;
    if (this.wait > 0 || !player) return;
    this.wait = REFRESH_SECONDS;
    for (const board of this.boards) {
      const near = Math.hypot(board.at.x - player.x, board.at.z - player.z) < READ_METERS;
      for (const screen of board.screens) screen.visible = near;
      if (!near) continue;
      const single = board.calls.length === 1 || board.calls[0].line.kind === 'trolley';
      const due = board.calls.flatMap(({ line, stop }) => arrivals(line, stop)).sort((a, b) => a.seconds - b.seconds).slice(0, single ? 3 : ROWS);
      this.draw(board, due.map(({ line, seconds }) => [line.kind === 'bus' ? line.title : line.sign === 'UTC' ? 'UTC Transit Center' : 'San Ysidro', minutesText(seconds)]));
    }
  }

  private draw(board: Board, rows: ReadonlyArray<readonly [string, string]>): void {
    const text = rows.map((row) => row.join()).join('|');
    if (text === board.shown || typeof document === 'undefined') return;
    board.shown = text;
    if (!board.canvas || !board.texture) {
      board.canvas = document.createElement('canvas');
      board.canvas.width = WIDE;
      board.canvas.height = TALL;
      board.texture = new THREE.CanvasTexture(board.canvas);
      markRedrawn(board.texture);
      board.texture.colorSpace = THREE.SRGBColorSpace;
      board.texture.anisotropy = 8;
      const material = new THREE.MeshBasicMaterial({ map: board.texture });
      for (const screen of board.screens) screen.material = material;
    }
    const ctx = board.canvas.getContext('2d')!, font = '"Helvetica Neue", Arial, sans-serif';
    ctx.fillStyle = '#0d1626';
    ctx.fillRect(0, 0, WIDE, TALL);
    ctx.fillStyle = '#1f5fc4';
    ctx.fillRect(0, 0, WIDE, 62);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 31px ${font}`;
    ctx.fillText(fits(ctx, board.heading, WIDE - 34), 17, 33);
    rows.forEach(([name, minutes], i) => {
      const y = 92 + i * 53;
      ctx.textAlign = 'right';
      ctx.font = `700 32px ${font}`;
      ctx.fillStyle = minutes.endsWith('min') ? '#ffffff' : '#7dffb0';
      ctx.fillText(minutes, WIDE - 17, y);
      const left = WIDE - 50 - ctx.measureText(minutes).width;
      ctx.textAlign = 'left';
      ctx.font = `500 30px ${font}`;
      ctx.fillStyle = '#d5e2f7';
      ctx.fillText(fits(ctx, name, left), 17, y);
      ctx.fillStyle = '#24344f';
      ctx.fillRect(17, y + 26, WIDE - 34, 2);
    });
    board.texture.needsUpdate = true;
  }

  dispose(): void {
    this.dark.dispose();
    for (const { screens, texture } of this.boards) {
      texture?.dispose();
      for (const screen of screens) { screen.geometry.dispose(); if (texture) (screen.material as THREE.Material).dispose(); }
    }
  }
}
