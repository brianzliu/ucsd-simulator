/**
 * Builds a room and turns it into something the player can walk into.
 *
 * A room has its own axes: x and z across the floor, y up from it. `place` says where the origin is at the real building and how
 * the room is turned, so the plan can follow the walls of the campus map. Everything is then lifted by `LIFT`.
 */
import * as THREE from 'three';
import { computeTimeOfDayLighting } from '../engine/lighting';
import type { StudentController } from '../game/player';
import type { TimeOfDayLighting } from '../types/engine';
import type { ColliderBox, DoorPortalWorld, WorldCoord } from '../types/world';
import { Field } from '../world/campusLife/athlete';
import type { Scene } from '../world/campusLife/game';
import { Company, Outing, type Sitter } from '../world/campusLife/pastimes';
import { Eye } from '../world/coast/cast';
import type { InteriorCellHandle } from '../world/interiorBridge';
import { canvas } from './finishes';
import { Outlook } from './outlook';
import { LIFT, type InteriorSite } from './site';

export type At = readonly [x: number, y: number, z: number];
/** true: blocks the way. 'walk': can also be stood on, for floors, landings and low platforms. */
export type Solid = boolean | 'walk';
export interface Placing { x: number; y: number; z: number; /** World heading of the room's own +z. */ yaw: number }
export interface Use { player: StudentController; portal: DoorPortalWorld; /** Moves the player elsewhere in the room, such as to another floor. */ go(x: number, y: number, z: number, yaw: number): void }

const cube = new THREE.BoxGeometry(1, 1, 1), tube = new THREE.CylinderGeometry(0.5, 0.5, 1, 14), UP = new THREE.Vector3(0, 1, 0);
interface Door { id: string; at: At; yaw: number }

export class Room {
  /** Holds what is drawn, in the room's own axes. Add anything the helpers below do not cover. */
  readonly group = new THREE.Group();
  readonly colliders: ColliderBox[] = [];
  /** Moves with time. `near` is the camera in the room's axes. */
  readonly moving: ((dt: number, time: number, near: THREE.Vector3) => void)[] = [];
  private readonly whole = new THREE.Group();
  private readonly eye = new Eye();
  private readonly parts = new Map<string, { geometry: THREE.BufferGeometry; material: THREE.Material; at: THREE.Matrix4[]; shadow: boolean }>();
  private readonly portals: DoorPortalWorld[] = [];
  private readonly uses = new Map<string, (use: Use) => void>();
  private readonly doors: Door[] = [];
  private readonly scenes: Scene[] = [];
  private readonly outlooks: Outlook[] = [];
  private readonly c: number; private readonly s: number;
  private shadow: THREE.Material | null = null;
  private readonly m = new THREE.Matrix4(); private readonly p = new THREE.Vector3(); private readonly q = new THREE.Quaternion(); private readonly k = new THREE.Vector3(); private readonly d = new THREE.Vector3();

  constructor(readonly site: InteriorSite, readonly place: Placing) {
    this.c = Math.cos(place.yaw); this.s = Math.sin(place.yaw);
    this.whole.name = `interior_${site.id}`;
    this.group.position.set(place.x, place.y + LIFT, place.z); this.group.rotation.y = place.yaw;
    this.whole.add(this.group, this.eye);
  }

  /** From the room's axes to the lifted room in the world. */
  world(x: number, y: number, z: number): WorldCoord { const { place, c, s } = this; return { x: place.x + x * c + z * s, y: place.y + LIFT + y, z: place.z - x * s + z * c }; }
  /** From a point on the campus map to the room's axes. */
  local(x: number, z: number): [x: number, z: number] { const dx = x - this.place.x, dz = z - this.place.z; return [dx * this.c - dz * this.s, dx * this.s + dz * this.c]; }

  // ---- Shapes. Repeats of one geometry and material become a single draw. ----

  /** Adds one copy of a shape. Structure such as walls, floors and ceilings should not cast shadows: the light comes from above. */
  put(geometry: THREE.BufferGeometry, material: THREE.Material, matrix: THREE.Matrix4, shadow = true): void {
    const key = `${geometry.uuid}${material.uuid}${shadow}`;
    let part = this.parts.get(key);
    if (!part) this.parts.set(key, part = { geometry, material, at: [], shadow });
    part.at.push(matrix.clone());
  }
  /** A box from its lowest corner to its highest. */
  box(material: THREE.Material, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, solid: Solid = false, shadow = false): void {
    this.put(cube, material, this.m.compose(this.p.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), this.q.identity(), this.k.set(x1 - x0, y1 - y0, z1 - z0)), shadow);
    if (solid) this.solid(x0, x1, y0, y1, z0, z1, { walkableTop: solid === 'walk' });
  }
  /** A box standing on (x, y, z) and turned by `yaw`: width along its x, height, depth along its z. */
  block(material: THREE.Material, x: number, y: number, z: number, yaw: number, w: number, h: number, d: number, solid: Solid = false, shadow = true): void {
    this.put(cube, material, this.m.compose(this.p.set(x, y + h / 2, z), this.q.setFromAxisAngle(UP, yaw), this.k.set(w, h, d)), shadow);
    if (solid) this.solidAt(x, y, z, yaw, w, h, d, { walkableTop: solid === 'walk' });
  }
  /** A straight wall from a to b, seen from above. */
  wall(material: THREE.Material, a: readonly [x: number, z: number], b: readonly [x: number, z: number], y0: number, y1: number, thick = 0.2, solid = true): void {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    this.block(material, (a[0] + b[0]) / 2, y0, (a[1] + b[1]) / 2, Math.atan2(-dz, dx), Math.hypot(dx, dz), y1 - y0, thick, solid, false);
  }
  /** A bar between two points, round or square. */
  bar(material: THREE.Material, a: At, b: At, thick: number, square = false, shadow = true): void {
    this.d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const l = this.d.length();
    this.q.setFromUnitVectors(UP, this.d.divideScalar(l || 1));
    this.put(square ? cube : tube, material, this.m.compose(this.p.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), this.q, this.k.set(thick, l, thick)), shadow);
  }
  /** A round column or disc standing on (x, y, z). */
  round(material: THREE.Material, x: number, y: number, z: number, across: number, h: number, solid: Solid = false, shadow = true): void {
    this.put(tube, material, this.m.compose(this.p.set(x, y + h / 2, z), this.q.identity(), this.k.set(across, h, across)), shadow);
    if (solid) this.solidAt(x, y, z, 0, across * 0.88, h, across * 0.88, { walkableTop: solid === 'walk' });
  }
  /** One copy of a finished shape. */
  thing(geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, yaw = 0, scale = 1, shadow = true): void {
    this.put(geometry, material, this.m.compose(this.p.set(x, y, z), this.q.setFromAxisAngle(UP, yaw), this.k.set(scale, scale, scale)), shadow);
  }
  /** A flat board whose middle is at (x, y, z) and which faces along `yaw`. For signs, screens, art and windows. */
  board(material: THREE.Material, x: number, y: number, z: number, yaw: number, w: number, h: number): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    mesh.position.set(x, y, z); mesh.rotation.y = yaw;
    this.group.add(mesh);
    return mesh;
  }
  /** A floor or ceiling of any outline, given as corners seen from above. `down` turns it to face the floor. */
  sheet(material: THREE.Material, ring: readonly (readonly [x: number, z: number])[], y: number, down = false): THREE.Mesh {
    const shape = new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, down ? z : -z)));
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(down ? Math.PI / 2 : -Math.PI / 2), material);
    mesh.position.y = y; mesh.receiveShadow = true;
    this.group.add(mesh);
    return mesh;
  }
  /** A soft dark patch under or beside furniture, which seats it on the floor. */
  ground(x: number, y: number, z: number, w: number, d: number, yaw = 0): void {
    this.shadow ??= new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.42, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, color: 0x0a0c14, alphaMap: canvas(64, 64, (ink) => {
      const image = ink.createImageData(64, 64), edge = (v: number): number => { const e = Math.min(1, Math.min(v, 63 - v) / 18); return e * e * (3 - 2 * e); };
      for (let i = 0; i < 4096; i++) { image.data.fill(255 * edge(i % 64) * edge(Math.floor(i / 64)), i * 4, i * 4 + 3); image.data[i * 4 + 3] = 255; }
      ink.putImageData(image, 0, 0);
    }) });
    this.put(flat, this.shadow, this.m.compose(this.p.set(x, y + 0.006, z), this.q.setFromAxisAngle(UP, yaw), this.k.set(w * 1.25, 1, d * 1.25)), false);
  }

  // ---- What stops the player ----

  solid(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, more: Partial<ColliderBox> = {}): void {
    this.solidAt((x0 + x1) / 2, y0, (z0 + z1) / 2, 0, x1 - x0, y1 - y0, z1 - z0, more);
  }
  solidAt(x: number, y: number, z: number, yaw: number, w: number, h: number, d: number, more: Partial<ColliderBox> = {}): void {
    const at = this.world(x, y + h / 2, z);
    this.colliders.push({ id: `${this.site.id}_${this.colliders.length}`, cx: at.x, cy: at.y, cz: at.z, halfW: w / 2, halfH: h / 2, halfD: d / 2, rotY: this.place.yaw + yaw, walkableTop: false, ...more });
  }
  /** Stairs climbing along `yaw` from the middle of the bottom edge. Every step can be stood on. Returns the run in metres. */
  stairs(material: THREE.Material, x: number, y: number, z: number, yaw: number, width: number, rise: number, tread = 0.29, open = false): number {
    const n = Math.max(1, Math.round(rise / 0.17)), step = rise / n, sx = Math.sin(yaw), sz = Math.cos(yaw);
    for (let i = 0; i < n; i++) {
      const at = (i + 0.5) * tread, top = (i + 1) * step, low = open ? top - 0.07 : Math.max(0, top - step - 0.32);
      this.block(material, x + sx * at, y + low, z + sz * at, yaw, width, top - low, tread + (open ? 0.03 : 0.002), false);
      this.solidAt(x + sx * at, y + (open ? low : 0), z + sz * at, yaw, width, open ? top - low : top, tread, { walkableTop: true });
    }
    return n * tread;
  }

  // ---- People and things to do ----

  /** The room as a flat field for people of `campusLife`: u is x and v is z. */
  field(floor = 0): Field { const { x, y, z, yaw } = this.place; return new Field(x, z, yaw, () => y + LIFT + floor); }
  /** People who stay where they are. `at` is { u: x, v: z }, `heading` the yaw they face. On the seat of a chair, give `seat` its height. */
  people(name: string, who: readonly Sitter[], floor = 0): Company { return this.scene(new Company(`${this.site.id}_${name}`, this.field(floor), who, Math.max(60, ...who.map(({ at }) => Math.hypot(at.u, at.v))))); }
  /** People walking there and back along a line. They are left out of the pictures for the windows. */
  walkers(name: string, line: readonly (readonly [x: number, z: number])[], count: number, floor = 0): Outing {
    const scene = this.scene(new Outing(`${this.site.id}_${name}`, this.field(floor), line.map(([u, v]) => ({ u, v })), { kind: 'stroll', count, pace: 1.1 }));
    scene.group.userData.unbaked = true;
    return scene;
  }
  scene<S extends Scene>(scene: S): S { this.scenes.push(scene); this.eye.add(scene.group); for (const ball of scene.balls) scene.group.add(ball.mesh); return scene; }

  /** Something to use with [F], within 4.6 m. `action` is the prompt, such as 'Sit down'. */
  spot(action: string, x: number, y: number, z: number, use: (use: Use) => void): void {
    const id = `${this.site.id}_spot_${this.portals.length}`;
    this.portals.push(this.portal(id, action, [x, y, z], 0));
    this.uses.set(id, use);
  }
  /** A chair the player can take. `stand` is where to get up, a clear point next to it. */
  seat(x: number, y: number, z: number, yaw: number, stand: readonly [x: number, z: number], height = 0.45, action = 'Sit down'): void {
    this.spot(action, x, y, z, ({ player }) => player.takeSeat({ at: this.world(x, y, z), yaw: yaw + this.place.yaw, seat: height, stand: this.world(stand[0], y, stand[1]) }));
  }
  /** Takes the player to another floor, such as by lift. */
  lift(action: string, from: At, to: At, yaw: number): void { this.spot(action, ...from, ({ go }) => go(...to, yaw)); }

  /**
   * The inside of a campus door. `at` is on the floor a step in from it and `yaw` looks into the room. The first is where the
   * player arrives if they came by a door without one.
   */
  door(id: string, at: At, yaw: number): void { this.doors.push({ id, at, yaw }); }
  /** What shows through the windows from inside. `at` is on the campus map, just outside the glass. Put the material on the panes. */
  outlook(x: number, y: number, z: number): THREE.ShaderMaterial { const one = new Outlook(new THREE.Vector3(x, y, z)); this.outlooks.push(one); return one.material; }

  private portal(id: string, action: string, at: At, yaw: number): DoorPortalWorld {
    return { spec: { id, buildingId: this.site.id, label: action, action, localOffset: [0, 0, 0], facingYawRad: yaw, interiorSceneId: this.site.id, spawnPointId: id, status: 'ready' }, buildingName: this.site.title, worldPos: this.world(...at), worldYawRad: yaw + this.place.yaw };
  }

  /** Call last. `from` is the campus door the player came by. The light is steady: `light` changes any part of it. */
  open(from: string | undefined, light: Partial<TimeOfDayLighting> = {}, dispose?: () => void): InteriorCellHandle {
    for (const { geometry, material, at, shadow } of this.parts.values()) {
      const mesh = new THREE.InstancedMesh(geometry, material, at.length);
      at.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      mesh.castShadow = shadow && !(material as THREE.Material).transparent; mesh.receiveShadow = true;
      if (material === this.shadow) mesh.renderOrder = 1;
      mesh.computeBoundingSphere();
      this.group.add(mesh);
    }
    this.parts.clear();
    if (!this.doors.length) throw new Error(`${this.site.id} has no door.`);
    for (const { id, at, yaw } of this.doors) this.portals.push(this.portal(id, `Leave ${this.site.title}`, at, yaw));
    const door = this.doors.find(({ id }) => id === from) ?? this.doors[0], near = new THREE.Vector3();
    const steady: TimeOfDayLighting = {
      ...computeTimeOfDayLighting(12.5), sunDirection: [0.22, 0.95, 0.2], sunColor: 0xfff6e8, sunIntensity: 1.5,
      ambientSkyColor: 0xf1f3f6, ambientGroundColor: 0xd2c9bc, ambientIntensity: 1.45, tint: [1, 1, 1], ...light,
    };
    this.whole.updateMatrixWorld(true);
    return {
      interiorSceneId: this.site.id, title: this.site.title, note: this.site.note, group: this.whole, colliders: this.colliders, exitPortals: this.portals, outlooks: this.outlooks,
      spawnCoord: this.world(...door.at), spawnYawRad: door.yaw + this.place.yaw,
      interact: (portal, player) => {
        const use = this.uses.get(portal.spec.id);
        use?.({ player, portal, go: (x, y, z, yaw) => { player.teleportTo(this.world(x, y, z), false, this.colliders); player.setYaw(yaw + this.place.yaw); } });
        return Boolean(use);
      },
      lighting: () => steady,
      update: (dt, time) => {
        const { x, y, z } = this.eye.at;
        for (const scene of this.scenes) {
          // A room is small and full, so people lose detail sooner than outdoors, and sooner still on another storey.
          const up = Math.max(0, Math.abs(y - scene.field.ground(scene.field.x, scene.field.z) - 1.6) - 1.5) * 3;
          scene.update(dt, (px, pz) => Math.hypot(px - x, pz - z, up) * 1.6);
        }
        near.copy(this.eye.at); this.group.worldToLocal(near);
        for (const move of this.moving) move(dt, time, near);
      },
      dispose: () => {
        dispose?.();
        for (const scene of this.scenes) scene.dispose();
        for (const one of this.outlooks) one.dispose();
        const seen = new Set<THREE.Material>();
        this.group.traverse((o) => {
          if (o instanceof THREE.InstancedMesh) o.dispose();
          const { geometry, material } = o as THREE.Mesh;
          if (geometry && geometry !== cube && geometry !== tube && geometry !== flat) geometry.dispose();
          for (const one of Array.isArray(material) ? material : [material]) if (one && !seen.has(one)) { seen.add(one); for (const value of Object.values(one)) if (value instanceof THREE.Texture) value.dispose(); one.dispose(); }
        });
      },
    };
  }
}
const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
