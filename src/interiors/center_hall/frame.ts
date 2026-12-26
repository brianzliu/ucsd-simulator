/** A part of a room laid out along its own axes: a wing at an angle, or the back of a facade. `u` runs along the wall and `v` away from it. */
import * as THREE from 'three';
import type { Room, Solid } from '../room';

/** A hole in a wall, from `a` to `b` along it and `y0` to `y1` up. */
export interface Hole { a: number; b: number; y0: number; y1: number }
type Mat = THREE.Material;
const flat = new THREE.PlaneGeometry(1, 1), at = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
/** As `Room.board`, but boards of one material become a single draw. */
export function board(room: Room, m: Mat, x: number, y: number, z: number, yaw: number, w: number, h: number): void {
  room.put(flat, m, at.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, yaw), new THREE.Vector3(w, h, 1)), false);
}

export class Frame {
  private readonly c: number; private readonly s: number;
  constructor(readonly room: Room, readonly x: number, readonly z: number, readonly yaw: number) { this.c = Math.cos(yaw); this.s = Math.sin(yaw); }

  at(u: number, v: number): [x: number, z: number] { return [this.x + u * this.c + v * this.s, this.z - u * this.s + v * this.c]; }
  box(m: Mat, u0: number, u1: number, y0: number, y1: number, v0: number, v1: number, solid: Solid = false, shadow = false): void {
    if (u1 - u0 < 0.002 || y1 - y0 < 0.002) return;
    const [x, z] = this.at((u0 + u1) / 2, (v0 + v1) / 2);
    this.room.block(m, x, y0, z, this.yaw, u1 - u0, y1 - y0, v1 - v0, solid, shadow);
  }
  /** A flat board. `yaw` is measured from +v. */
  board(m: Mat, u: number, y: number, v: number, yaw: number, w: number, h: number): void { const [x, z] = this.at(u, v); board(this.room, m, x, y, z, yaw + this.yaw, w, h); }
  sheet(m: Mat, u0: number, u1: number, v0: number, v1: number, y: number, down = false): void { this.room.sheet(m, [this.at(u0, v0), this.at(u1, v0), this.at(u1, v1), this.at(u0, v1)], y, down); }
  /** Floor with something to stand on. */
  floor(m: Mat, u0: number, u1: number, v0: number, v1: number, y = 0): void {
    this.sheet(m, u0, u1, v0, v1, y);
    const [x, z] = this.at((u0 + u1) / 2, (v0 + v1) / 2);
    this.room.solidAt(x, y - 0.3, z, this.yaw, u1 - u0, 0.3, v1 - v0, { walkableTop: true });
  }
  /** Wall along u between v0 and v1 with holes in it. Glass in a hole needs its own collider. */
  wall(m: Mat, u0: number, u1: number, y0: number, y1: number, v0: number, v1: number, holes: readonly Hole[] = [], solid = true): void {
    let at = u0;
    for (const h of [...holes].sort((p, q) => p.a - q.a)) {
      this.box(m, at, h.a, y0, y1, v0, v1, solid);
      this.box(m, h.a, h.b, y0, h.y0, v0, v1, solid);
      this.box(m, h.a, h.b, h.y1, y1, v0, v1, solid && h.y1 < 2.2);
      at = h.b;
    }
    this.box(m, at, u1, y0, y1, v0, v1, solid);
  }
  /** Wall across, along v. */
  cross(m: Mat, u: number, y0: number, y1: number, v0: number, v1: number, thick = 0.2): void { this.box(m, u - thick / 2, u + thick / 2, y0, y1, v0, v1, true); }
}
