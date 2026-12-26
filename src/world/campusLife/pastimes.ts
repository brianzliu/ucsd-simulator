/** What people do between classes: throwing a disc, yoga, slacklining, picnics, study groups, stalls, tours, dogs and queues. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { LocalKind } from '../../types/game';
import type { StanceName } from '../../game/people/moves';
import type { PoseName } from '../../game/people/poses';
import type { Look } from '../../game/people/wardrobe';
import { Athlete, Ball, type AthleteSpec, type Field, type Point, type Spot } from './athlete';
import { Scene } from './game';
import { GOLD, NAVY, SPORTY_WOMEN, SHORTS_MEN, WHITE, paint } from './kits';

const box = (w: number, h: number, d: number, color: number, x: number, y: number, z: number, roughness = 0.8): THREE.Mesh => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), paint(color, roughness));
  mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
};
const rod = (r: number, h: number, color: number, x: number, y: number, z: number): THREE.Mesh => {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 8), paint(color, 0.45));
  mesh.position.set(x, y, z); mesh.castShadow = true;
  return mesh;
};

/** Stands things on the ground of a field. Objects inside use the field's own axes: x is u and z is v. */
function lay(scene: Scene, u: number, v: number, turn: number, ...things: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group(), { field } = scene;
  g.position.set(field.worldX(u, v), field.floor(u, v), field.worldZ(u, v));
  g.rotation.y = field.yaw + turn;
  // One mesh for each material, so a stall is a few draws rather than thirty.
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>(), whole = new THREE.Group();
  whole.add(...things);
  whole.updateMatrixWorld(true);
  whole.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const geometry = (o.geometry as THREE.BufferGeometry).clone().applyMatrix4(o.matrixWorld), material = o.material as THREE.Material;
    parts.set(material, [...parts.get(material) ?? [], geometry]);
  });
  for (const [material, pieces] of parts) {
    const mesh = new THREE.Mesh(mergeGeometries(pieces)!, material);
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
  }
  scene.group.add(g);
  return g;
}

class Disc extends Ball {
  private from: Point = { u: 0, v: 0, h: 1 }; private to: Point = { u: 0, v: 0, h: 1 };
  private t = 0; private length = 1; private bend = 0;
  private readonly tilt = new THREE.Group();
  constructor(field: Field, color: number) {
    super(field, 0.02, new THREE.Group());
    const profile = [[0, 0.012], [0.1, 0.012], [0.128, 0.004], [0.136, -0.012], [0.13, -0.014]].map(([r, y]) => new THREE.Vector2(r, y));
    const plate = new THREE.Mesh(new THREE.LatheGeometry(profile, 22), paint(color, 0.4, { side: THREE.DoubleSide }));
    plate.castShadow = true;
    this.tilt.add(plate); this.mesh.add(this.tilt);
  }
  /** Floats flat, curving to one side on the way. */
  sail(to: Point, time: number, bend: number): void { this.held = false; this.from = { u: this.u, v: this.v, h: this.h }; this.to = to; this.t = 0; this.length = time; this.bend = bend; }
  get left(): number { return this.length - this.t; }
  override step(dt: number): void {
    if (this.held) return;
    this.t = Math.min(this.length, this.t + dt);
    const k = this.t / this.length, { from, to } = this, du = to.u - from.u, dv = to.v - from.v, arch = 4 * k * (1 - k);
    this.u = from.u + du * k - dv * 0.12 * this.bend * arch; this.v = from.v + dv * k + du * 0.12 * this.bend * arch;
    this.h = from.h + (to.h - from.h) * k + arch * 0.045 * Math.hypot(du, dv);
    this.tilt.rotation.z = this.bend * 0.3;
  }
  override draw(dt: number): void { super.draw(dt); this.mesh.rotation.set(0, 0, 0); }
}

/** A few friends in a loose ring. Now and then somebody runs for a long one. */
export class Frisbee extends Scene {
  private readonly disc: Disc;
  private holder = 0; private next = 1; private timer = 0; private thrown = false; private winding = false;

  constructor(name: string, field: Field, private readonly count = 4, private readonly radius = 8, color = 0xf2f0e6) {
    super(name, field, radius + 5);
    this.balls.push(this.disc = new Disc(field, color));
    for (let i = 0; i < count; i++) {
      const at = this.ring(i), women = i % 2;
      this.add(new Athlete(field, { id: `${name}_${i}`, kind: 'disc_player', look: { template: (women ? SPORTY_WOMEN : SHORTS_MEN)[(i + name.length) % 3], bag: null }, at, fast: 5.6 }));
    }
  }
  private ring(i: number): Spot { const a = i / this.count * Math.PI * 2 + 0.4, r = this.radius * (0.85 + (i * 37 % 10) / 32); return { u: Math.sin(a) * r, v: Math.cos(a) * r }; }

  protected play(dt: number): void {
    const { people, disc } = this, p = people[this.holder], q = people[this.next];
    this.timer += dt;
    people.forEach((a, i) => { a.watch = disc; if (i !== this.next || !this.thrown) { const home = this.ring(i); a.go(home.u, home.v, 2); } });
    if (!this.thrown) {
      disc.carry(p.hand('R', 0.16));
      if (!this.winding && this.timer > 1.4) { this.winding = true; p.fixed = Math.atan2(q.u - p.u, q.v - p.v); p.play('disc'); }
      if (this.winding && p.motion.strikes()) {
        const long = this.chance(0.3), home = this.ring(this.next), k = long ? 1.55 : 1, to = { u: home.u * k + this.between(-1.2, 1.2), v: home.v * k + this.between(-1.2, 1.2), h: 1.25 };
        const d = Math.hypot(to.u - p.u, to.v - p.v), t = Math.max(long ? 2.1 : 0.9, d / 9.5);
        disc.sail(to, t, this.between(-1, 1)); this.thrown = true;
        p.fixed = null;
        q.go(to.u, to.v, 5.6);
      }
      return;
    }
    if (disc.left < 0.2 && !q.motion.busy) q.play('catchChest');
    if (disc.left > 0) return;
    this.holder = this.next; this.thrown = this.winding = false; this.timer = 0;
    while (this.next === this.holder) this.next = Math.floor(this.random() * this.count);
  }
}

const MATS = [0x5b4a86, 0x2f7f86, 0xb0566b, 0x3f6d3f, 0x37598f, 0x8a6b3a];
/** A class on mats, following whoever stands in front. */
export class Yoga extends Scene {
  private timer = 0;
  private static readonly FLOW: readonly (readonly [StanceName | null, number])[] = [[null, 5], ['mountain', 6], ['fold', 6], ['dog', 9], ['fold', 4], ['mountain', 5], ['warrior', 10], ['tree', 10]];
  constructor(name: string, field: Field, rows = 3, across = 4) {
    super(name, field, 7);
    const at: Spot[] = [{ u: 0, v: 4.4 }];
    for (let r = 0; r < rows; r++) for (let c = 0; c < across; c++) at.push({ u: (c - (across - 1) / 2) * 2.1 + (r % 2) * 0.5, v: 1 - r * 2.4 });
    at.forEach((p, i) => {
      const w = i % 4 !== 3;
      this.add(new Athlete(field, { id: `${name}_${i}`, kind: 'yogi', look: { template: (w ? SPORTY_WOMEN : SHORTS_MEN)[i % (w ? 7 : 3)], bag: null, cap: null, headphones: null }, at: p, heading: i ? 0 : Math.PI }));
      lay(this, p.u, p.v, i ? 0 : Math.PI, box(0.64, 0.012, 1.85, MATS[i % 6], 0, 0.012, 0, 0.95));
    });
  }
  protected play(dt: number): void {
    this.timer += dt;
    this.people.forEach((p, i) => {
      // Everybody is a little behind the teacher.
      let t = (this.timer - (i ? 0.5 + (i * 29 % 10) * 0.08 : 0) + 55) % 55, step: StanceName | null = null;
      for (const [name, length] of Yoga.FLOW) { if (t < length) { step = name; break; } t -= length; }
      p.hold(step);
    });
  }
}

export class Slackline extends Scene {
  private along = 0; private dir = 1; private timer = 0;
  constructor(name: string, field: Field, private readonly span = 11) {
    super(name, field, 8);
    const half = span / 2;
    // Crossed poles hold the line up at either end.
    for (const s of [-1, 1]) lay(this, 0, s * half, 0, ...[-1, 1].map((side) => { const pole = rod(0.05, 1.1, 0x9a7a50, side * 0.24, 0.4, 0); pole.rotation.z = side * 0.55; return pole; }));
    lay(this, 0, 0, 0, box(0.05, 0.012, span, 0xe0512f, 0, 0.55, 0));
    this.add(new Athlete(field, { id: `${name}_walker`, kind: 'slackliner', look: { template: 'white_m1', bag: null }, at: { u: 0, v: -half + 1 }, lift: 0.555 }));
    this.add(new Athlete(field, { id: `${name}_spotter`, kind: 'slackliner', look: { template: 'hisp_f2', bag: null }, at: { u: 1.7, v: 0 } }));
    this.add(new Athlete(field, { id: `${name}_friend`, kind: 'slackliner', look: { template: 'black_f2', bag: null }, at: { u: -2.4, v: 1.6 }, seat: 0.05, pose: 'sit', heading: Math.PI / 2 }));
  }
  protected play(dt: number): void {
    const [w, spot] = this.people, end = this.span / 2 - 0.9;
    this.timer += dt;
    // Two steps, a wobble, and on again.
    const going = Math.sin(this.timer * 1.1) > -0.45;
    this.along += this.dir * dt * (going ? 0.42 : 0);
    if (Math.abs(this.along) > end) { this.along = Math.sign(this.along) * end; this.dir = -this.dir; }
    w.u = 0; w.v = this.along; w.fixed = this.dir > 0 ? 0 : Math.PI; w.hold('balance');
    w.du = 0; w.dv = this.dir * (going ? 0.42 : 0);
    spot.go(1.5, this.along - this.dir * 0.4, 1); spot.watch = w;
  }
}

/** People who mostly stay where they are, each with a pose, a seat or a stance. */
export interface Sitter { at: Spot; heading: number; kind: LocalKind; pose?: PoseName; seat?: number; stance?: StanceName; look?: Look; watch?: Spot; chat?: boolean }
export class Company extends Scene {
  private readonly turn = { at: 0, until: 0 };
  private readonly parts: readonly Sitter[];
  constructor(name: string, field: Field, parts: readonly Sitter[], reach = 4) {
    super(name, field, reach);
    this.parts = parts;
    parts.forEach((p, i) => {
      const spec: AthleteSpec = { id: `${name}_${i}`, kind: p.kind, look: { bag: null, ...p.look }, at: p.at, heading: p.heading, pose: p.pose ?? 'stand', seat: p.seat };
      const a = this.add(new Athlete(field, spec));
      a.fixed = p.seat !== undefined || !p.watch ? p.heading : null;
      a.watch = p.watch ?? null;
      if (p.stance) a.hold(p.stance);
    });
  }
  protected play(dt: number): void {
    // One of those who chat speaks at a time.
    const talkers = this.parts.map((p, i) => ({ p, i })).filter(({ p }) => p.chat);
    if (!talkers.length) return;
    if ((this.turn.until -= dt) < 0) { this.turn.until = this.between(2.5, 6); this.turn.at = this.pick(talkers).i; }
    for (const { p, i } of talkers) {
      const { person } = this.people[i];
      if (!person) continue;
      if (p.seat === undefined && !p.stance) { this.people[i].pose = i === this.turn.at ? 'talk' : p.pose ?? 'stand'; this.people[i].who?.resting(this.people[i].pose); }
      const speaker = this.people[this.turn.at], gaze = this.gazes[i] ??= new THREE.Vector3();
      if (i !== this.turn.at && speaker.person) { gaze.copy(speaker.person.group.position).y += p.seat !== undefined ? 0.8 : 1.6; person.gaze ??= gaze; }
    }
  }
  private readonly gazes: THREE.Vector3[] = [];
}

export function picnic(name: string, field: Field, count = 4, cloth = 0xb8413a): Company {
  const people: Sitter[] = Array.from({ length: count }, (_, i) => {
    const a = i / count * Math.PI * 2 + 0.5;
    return { at: { u: Math.sin(a) * 1.15, v: Math.cos(a) * 1.15 }, heading: a + Math.PI, kind: 'picnicker', pose: 'sit', seat: 0.06, chat: true };
  });
  const scene = new Company(name, field, people);
  const squares = [];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2) squares.push(box(0.4, 0.004, 0.4, 0xf0ebe0, (i - 2.5) * 0.4, 0.024, (j - 2.5) * 0.4, 0.95));
  lay(scene, 0, 0, 0.2, box(2.4, 0.02, 2.4, cloth, 0, 0.012, 0, 0.95), ...squares, box(0.42, 0.24, 0.28, 0xb58a52, 0.25, 0.14, 0.1), box(0.44, 0.03, 0.3, 0x8f6636, 0.25, 0.27, 0.1), rod(0.035, 0.2, 0x3f7f57, -0.25, 0.12, 0.2), rod(0.035, 0.17, 0xd9c14b, -0.36, 0.11, 0.05), box(0.24, 0.05, 0.24, 0xe6e0d0, -0.15, 0.05, -0.3));
  return scene;
}

export function studyGroup(name: string, field: Field, count = 4): Company {
  const people: Sitter[] = Array.from({ length: count }, (_, i) => {
    const a = i / 4 * Math.PI * 2;
    return { at: { u: Math.sin(a) * 0.92, v: Math.cos(a) * 0.92 }, heading: a + Math.PI, kind: 'studying', pose: i % 2 ? 'sit' : 'laptop', seat: 0.45, chat: i % 2 === 1 || count < 3 };
  });
  const scene = new Company(name, field, people), chairs = Array.from({ length: 4 }, (_, i) => {
    const a = i / 4 * Math.PI * 2, g = new THREE.Group();
    g.add(box(0.42, 0.03, 0.42, 0x2f4a6b, 0, 0.435, 0), box(0.42, 0.42, 0.03, 0x2f4a6b, 0, 0.72, -0.23), ...[-0.18, 0.18].flatMap((x) => [-0.18, 0.18].map((z) => rod(0.012, 0.43, 0xb8bcc0, x, 0.215, z))));
    g.position.set(Math.sin(a) * 0.95, 0, Math.cos(a) * 0.95); g.rotation.y = a + Math.PI;
    return g;
  });
  const top = rod(0.55, 0.035, 0xd8d6cf, 0, 0.73, 0);
  lay(scene, 0, 0, 0, top, rod(0.035, 0.72, 0x8a9096, 0, 0.36, 0), rod(0.28, 0.02, 0x8a9096, 0, 0.012, 0), ...chairs, box(0.3, 0.012, 0.21, 0x8f959c, 0.02, 0.755, 0.27), box(0.21, 0.02, 0.29, 0xf0eee6, -0.26, 0.76, 0.02), rod(0.035, 0.1, 0xe9e5da, 0.26, 0.8, -0.1));
  return scene;
}

/** A table under a canopy with a banner, two people behind it and somebody asking. +v faces the walk. */
export function stall(name: string, field: Field, club: string, color: number, trim = WHITE): Company {
  const scene = new Company(name, field, [
    { at: { u: -0.55, v: -0.75 }, heading: 0, kind: 'tabler', chat: true, look: { top: color } },
    { at: { u: 0.6, v: -0.8 }, heading: 0.1, kind: 'tabler', pose: 'phone', look: { top: color } },
    { at: { u: 1.75, v: 0.9 }, heading: 0.4, kind: 'tabler', stance: 'flyer', look: { top: color } },
    { at: { u: -0.4, v: 1.05 }, heading: Math.PI, kind: 'queuing', chat: true },
  ]);
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 160;
  const c = canvas.getContext('2d')!; c.fillStyle = `#${color.toString(16).padStart(6, '0')}`; c.fillRect(0, 0, 512, 160);
  c.fillStyle = `#${trim.toString(16).padStart(6, '0')}`; c.font = '700 58px "Avenir Next", "Helvetica Neue", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const words = club.split('|'); words.forEach((w, i) => c.fillText(w, 256, 80 + (i - (words.length - 1) / 2) * 62, 480));
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.56), new THREE.MeshStandardMaterial({ map, roughness: 0.9 }));
  banner.position.set(0, 0.44, 0.385);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.98, 0.62, 4, 1, true).rotateY(Math.PI / 4), paint(color, 0.85, { side: THREE.DoubleSide }));
  roof.position.y = 2.55; roof.castShadow = true;
  const valance = [0, 1, 2, 3].map((i) => { const b = box(2.8, 0.2, 0.015, color, Math.sin(i * Math.PI / 2) * 1.4, 2.16, Math.cos(i * Math.PI / 2) * 1.4); b.rotation.y = i * Math.PI / 2; return b; });
  lay(scene, 0, 0, 0, box(1.84, 0.7, 0.74, color, 0, 0.37, 0, 0.95), box(1.86, 0.03, 0.76, 0xe9e6de, 0, 0.735, 0), banner, roof, ...valance,
    ...[-1.38, 1.38].flatMap((x) => [-1.38, 1.38].map((z) => rod(0.02, 2.25, 0xd5d8da, x, 1.12, z))),
    box(0.22, 0.1, 0.3, 0xf3f1ea, -0.6, 0.8, 0.05), box(0.26, 0.16, 0.2, trim, 0.55, 0.83, 0), box(0.2, 0.03, 0.28, 0xd8a84a, 0.05, 0.765, 0.1));
  return scene;
}

/** Spectators in a loose row along the edge of a game, all watching its ball. */
export function onlookers(name: string, field: Field, spots: readonly Spot[], ball: Spot, sitting: boolean): Company {
  return new Company(name, field, spots.map((at, i) => {
    const heading = Math.atan2(-at.u, 0);
    return sitting && i % 3 !== 2 ? { at, heading, kind: 'onlooker', pose: 'sit', seat: 0.06, chat: i % 2 === 0 } : { at, heading, kind: 'onlooker', watch: ball, pose: (['crossed', 'phone', 'stand'] as const)[i % 3], look: i % 4 === 0 ? { top: NAVY, cap: GOLD } : {} };
  }), 12);
}

/** A row that moves up one place every little while; whoever has been served goes to the back. */
export class Queue extends Scene {
  private timer = 3; private order: number[];
  constructor(name: string, field: Field, count = 5) {
    super(name, field, count);
    this.order = Array.from({ length: count }, (_, i) => i);
    for (let i = 0; i < count; i++) this.add(new Athlete(field, { id: `${name}_${i}`, kind: 'queuing', look: {}, at: this.slot(i), heading: 0, pose: (['stand', 'phone', 'crossed'] as const)[i % 3], fast: 1.3 }));
  }
  private slot(i: number): Spot { return { u: (i * 37 % 10) / 40, v: -i * 1.05 }; }
  protected play(dt: number): void {
    if ((this.timer -= dt) < 0) { this.timer = this.between(9, 16); const first = this.people[this.order.shift()!]; this.order.push(this.people.indexOf(first)); this.leaving = first; first.go(1.8, -0.8, 1.2); }
    this.order.forEach((who, i) => {
      const p = this.people[who], s = this.slot(i);
      if (p === this.leaving) { if (p.u > 1.4 || p.v < -this.people.length * 0.7) { if (p.v < -this.people.length * 0.9) this.leaving = null; else p.go(1.8, -this.people.length, 1.2); } return; }
      p.go(s.u, s.v, 1.1); p.watch = { u: p.u, v: p.v + 3 };
    });
  }
  private leaving: Athlete | null = null;
}

/** A line to walk along, in the axes of the field, with the distance to every corner. */
class Track {
  private readonly ends: number[] = [0];
  constructor(private readonly points: readonly Spot[]) {
    for (let i = 1; i < points.length; i++) this.ends.push(this.ends[i - 1] + Math.hypot(points[i].u - points[i - 1].u, points[i].v - points[i - 1].v));
  }
  get length(): number { return this.ends.at(-1)!; }
  at(s: number, side = 0): Spot & { heading: number } {
    const { points, ends } = this;
    let i = 1;
    while (i < points.length - 1 && ends[i] < s) i++;
    const a = points[i - 1], b = points[i], l = ends[i] - ends[i - 1] || 1, k = Math.max(0, Math.min(1, (s - ends[i - 1]) / l)), du = (b.u - a.u) / l, dv = (b.v - a.v) / l;
    return { u: a.u + (b.u - a.u) * k + dv * side, v: a.v + (b.v - a.v) * k - du * side, heading: Math.atan2(du, dv) };
  }
}

/** Runners, a guided tour or somebody with a dog: a group that goes along a path and back again. */
export class Outing extends Scene {
  private s = 0; private dir = 1; private wait = 0; private readonly track: Track; private stops: number[];
  private readonly beasts: Dog[] = [];
  constructor(name: string, field: Field, points: readonly Spot[], private readonly spec: { kind: 'run' | 'tour' | 'dog' | 'stroll'; count: number; pace: number; side?: number }) {
    super(name, field, Math.max(...points.map((p) => Math.hypot(p.u, p.v))));
    this.track = new Track(points);
    this.ground = [0, 0];
    this.stops = spec.kind === 'tour' ? [0.2, 0.5, 0.8].map((k) => k * this.track.length) : [];
    for (let i = 0; i < spec.count; i++) {
      const at = this.slot(i), w = i % 2 === 0;
      const look: Look = spec.kind === 'run' ? { template: (w ? SPORTY_WOMEN : SHORTS_MEN)[i % 3], top: NAVY, bag: null, headphones: null, cap: null } : spec.kind === 'tour' && i === 0 ? { top: NAVY, cap: GOLD, bag: null } : {};
      this.add(new Athlete(field, { id: `${name}_${i}`, kind: spec.kind === 'stroll' ? 'fan' : spec.kind === 'run' ? 'onlooker' : spec.kind === 'dog' ? 'dog_walker' : i ? 'visitor' : 'tour_guide', look, at, fast: spec.pace * 1.5 }));
      if (spec.kind === 'dog') { const dog = new Dog(field, [0xb98a55, 0x3a2c22, 0xd8cbb4, 0x77706a][(i + name.length) % 4], 0.8 + (name.length % 3) * 0.18); this.beasts.push(dog); this.group.add(dog.group, dog.lead); }
    }
  }
  private slot(i: number): Spot & { heading: number } {
    const { kind, side = 0 } = this.spec, row = kind === 'tour' ? (i ? 1 + Math.floor((i - 1) / 3) : 0) : Math.floor(i / 2), col = kind === 'tour' ? (i ? (i - 1) % 3 - 1 : 0) : i % 2 - 0.5;
    return this.track.at(this.s - this.dir * row * (kind === 'stroll' ? 9 : kind === 'run' ? 1.6 : 1.3) - (kind === 'tour' && i ? this.dir : 0), side + (col * (kind === 'tour' ? 1.05 : 0.95) + (i * 29 % 10 - 5) * 0.04) * this.dir);
  }
  protected play(dt: number): void {
    const { spec, people } = this;
    if (this.wait > 0) {
      this.wait -= dt;
      const [guide, ...rest] = people;
      if (spec.kind === 'tour') {
        guide.watch = rest[4] ?? rest[0]; guide.pose = Math.sin(this.wait * 0.9) > 0.3 ? 'point' : 'talk'; guide.stay();
        rest.forEach((p, i) => { const a = guide.heading + (i - (rest.length - 1) / 2) * 0.34, r = 2.4 + (i % 2) * 0.9; p.go(guide.u + Math.sin(a) * r, guide.v + Math.cos(a) * r, 1.4); p.watch = guide; p.pose = i % 5 === 3 ? 'phone' : i % 4 === 1 ? 'crossed' : 'stand'; });
        for (const p of people) p.who?.resting(p.pose);
      }
      return;
    }
    const before = this.s;
    this.s += this.dir * spec.pace * dt;
    if (this.stops.some((at) => (at - before) * (at - this.s) <= 0)) this.wait = 16;
    if (this.s > this.track.length || this.s < 0) { this.s = Math.max(0, Math.min(this.track.length, this.s)); this.dir = -this.dir; }
    people.forEach((p, i) => { const s = this.slot(i); p.watch = null; if (p.pose !== 'stand') { p.pose = 'stand'; p.who?.resting('stand'); } p.go(s.u, s.v, spec.pace * 1.35); if (spec.kind === 'dog') p.hold('leash'); });
  }
  protected override dress(dt: number): void { this.beasts.forEach((dog, i) => dog.update(dt, this.people[i])); }
}

/** A small dog on a lead: trots ahead, stops to sniff and catches up. */
class Dog {
  readonly group = new THREE.Group();
  readonly lead: THREE.Line;
  private readonly legs: THREE.Object3D[] = [];
  private readonly head = new THREE.Group(); private readonly tail: THREE.Object3D;
  private u: number | null = null; private v = 0; private heading = 0; private beat = 0; private sniff = 0; private next = 6;
  constructor(private readonly field: Field, color: number, private readonly size: number) {
    const fur = paint(color, 0.95), dark = paint(0x1a1614, 0.6);
    const part = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, to: THREE.Object3D = this.group): THREE.Mesh => { const mesh = new THREE.Mesh(g, m); mesh.position.set(x, y, z); mesh.castShadow = true; to.add(mesh); return mesh; };
    part(new THREE.CapsuleGeometry(0.115, 0.36, 5, 12).rotateX(Math.PI / 2), fur, 0, 0.42, 0);
    part(new THREE.SphereGeometry(0.135, 12, 9).scale(1, 1.1, 1.15), fur, 0, 0.42, 0.16);
    part(new THREE.CapsuleGeometry(0.07, 0.16, 4, 10).rotateX(0.75), fur, 0, 0.54, 0.29);
    this.head.position.set(0, 0.64, 0.37); this.group.add(this.head);
    part(new THREE.SphereGeometry(0.095, 12, 9), fur, 0, 0, 0, this.head);
    part(new THREE.CapsuleGeometry(0.043, 0.09, 4, 8).rotateX(Math.PI / 2), fur, 0, -0.03, 0.12, this.head);
    part(new THREE.SphereGeometry(0.02, 8, 6), dark, 0, -0.015, 0.205, this.head);
    for (const s of [-1, 1]) {
      part(new THREE.SphereGeometry(0.013, 6, 5), dark, s * 0.045, 0.025, 0.08, this.head);
      part(new THREE.SphereGeometry(0.05, 8, 6).scale(0.35, 1.1, 0.7), fur, s * 0.09, 0, -0.02, this.head);
    }
    for (const [x, z] of [[-0.075, 0.2], [0.075, 0.2], [-0.075, -0.2], [0.075, -0.2]]) {
      const hip = new THREE.Group(); hip.position.set(x, 0.4, z); this.group.add(hip); this.legs.push(hip);
      part(new THREE.CapsuleGeometry(0.036, 0.3, 4, 8), fur, 0, -0.19, 0, hip); part(new THREE.SphereGeometry(0.04, 8, 5).scale(1, 0.6, 1.3), fur, 0, -0.375, 0.015, hip);
    }
    this.tail = new THREE.Group(); this.tail.position.set(0, 0.5, -0.28); this.group.add(this.tail);
    part(new THREE.CapsuleGeometry(0.022, 0.22, 3, 6).rotateX(-0.6), fur, 0, 0.1, -0.07, this.tail);
    this.group.scale.setScalar(size);
    this.group.traverse((o) => { o.raycast = () => {}; });
    this.lead = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(27), 3)), new THREE.LineBasicMaterial({ color: 0x8c2f2a }));
    this.lead.frustumCulled = false; this.lead.raycast = () => {};
  }
  update(dt: number, owner: Athlete): void {
    if (this.u === null) { const p = owner.ahead(-0.5, 0, 1); this.u = p.u; this.v = p.v; }
    this.next -= dt;
    if (this.next < 0) { this.sniff = 2.2; this.next = 7 + Math.random() * 9; }
    this.sniff -= dt;
    const nose = this.sniff > 0, want = owner.ahead(-0.55, 0, 1.15), du = want.u - this.u, dv = want.v - this.v, d = Math.hypot(du, dv), pace = nose && d < 1.9 ? 0 : Math.min(3.2, d * 2.2) * (d > 0.12 ? 1 : 0);
    if (pace > 0.05) { this.u += du / d * pace * dt; this.v += dv / d * pace * dt; const turn = Math.atan2(du, dv) - this.heading; this.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 7); }
    const { field, size } = this, x = field.worldX(this.u, this.v), z = field.worldZ(this.u, this.v), y = field.ground(x, z);
    this.beat += pace * dt * 6.4 / size;
    const swing = Math.min(0.6, pace * 0.42);
    this.legs.forEach((leg, i) => { leg.rotation.x = Math.sin(this.beat + (i === 0 || i === 3 ? 0 : Math.PI)) * swing; });
    this.group.position.set(x, y + Math.abs(Math.sin(this.beat)) * 0.012, z); this.group.rotation.y = field.yaw + this.heading;
    this.head.rotation.x += ((nose ? 1.1 : 0) - this.head.rotation.x) * Math.min(1, dt * 6); this.head.position.y += ((nose ? 0.36 : 0.64) - this.head.position.y) * Math.min(1, dt * 6);
    this.tail.rotation.z = Math.sin(performance.now() / 90) * 0.5;
    const hand = owner.hand('R'), hx = field.worldX(hand.u, hand.v), hz = field.worldZ(hand.u, hand.v), hy = field.ground(hx, hz) + hand.h, nx = x + Math.sin(this.group.rotation.y) * 0.24 * size, nz = z + Math.cos(this.group.rotation.y) * 0.24 * size, ny = y + 0.55 * size, slack = Math.max(0.05, 0.5 - d * 0.2);
    const a = this.lead.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < 9; i++) { const k = i / 8; a.setXYZ(i, hx + (nx - hx) * k, Math.max(y + 0.03, hy + (ny - hy) * k - slack * 4 * k * (1 - k) * 0.6), hz + (nz - hz) * k); }
    a.needsUpdate = true;
  }
}

/** Somebody with a camera and whoever they are taking pictures of. The photographer steps about for the angle. */
export class PhotoShoot extends Scene {
  private timer = 0;
  constructor(name: string, field: Field, count = 1, private readonly back = 3.4) {
    super(name, field, 4);
    const p = this.add(new Athlete(field, { id: `${name}_photographer`, kind: 'photographer', look: { bag: null }, at: { u: 0, v: -back }, fast: 1.2 }));
    const body = new THREE.Group(); body.add(box(0.14, 0.09, 0.06, 0x1c1d20, 0, 0.02, 0.05), new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.09, 12).rotateX(Math.PI / 2).translate(0, 0.02, 0.12), paint(0x111214, 0.35)));
    p.worn.push({ object: body, bone: 'handR', x: 0.05, y: 0.02, z: 0.03 });
    for (let i = 0; i < count; i++) this.add(new Athlete(field, { id: `${name}_${i}`, kind: 'visitor', look: { bag: null }, at: { u: (i - (count - 1) / 2) * 0.62, v: 0 }, heading: Math.PI }));
  }
  protected play(dt: number): void {
    const [p, ...who] = this.people, beat = Math.floor((this.timer += dt) / 6) % 4;
    p.go([0, 0.9, -0.7, 0.3][beat], -this.back + [0, 0.3, 0.2, -0.4][beat], 1); p.watch = who[0];
    p.hold(this.timer % 6 > 1.4 ? 'camera' : 'keepHold');
    who.forEach((w, i) => { w.watch = p; const pose = (['stand', 'wave', 'cheer', 'crossed'] as const)[(beat + i) % 4]; if (w.pose !== pose) { w.pose = pose; w.who?.resting(pose); } });
  }
}
