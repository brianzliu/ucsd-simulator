/** The Triton cheer squad beside the baskets, the benches, and the paper that falls when the Tritons win. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { LocalKind } from '../../types/game';
import type { StanceName } from '../../game/people/moves';
import type { PoseName } from '../../game/people/poses';
import { seededRandom, type Look } from '../../game/people/wardrobe';
import { Athlete, walkOff, walkOn, type Field, type Spot } from '../../world/campusLife/athlete';
import { Scene } from '../../world/campusLife/game';
import { GOLD, NAVY, TEAMS, WHITE, kit, paint } from '../../world/campusLife/kits';
import { HALF_L } from './graphics';

const random = seededRandom('pompons');
/** A bush of thin strips. */
function pompon(): THREE.BufferGeometry {
  const strips = Array.from({ length: 64 }, () => {
    const g = new THREE.PlaneGeometry(0.02, 0.19).translate(0, 0.09, 0), z = random() * 2 - 1, a = random() * 6.28, r = Math.sqrt(1 - z * z);
    return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(r * Math.cos(a), z, r * Math.sin(a)))) as THREE.BufferGeometry;
  });
  return mergeGeometries(strips)!;
}
/** A pleated skirt round the hips, hanging from its waist. */
function skirt(): THREE.BufferGeometry {
  const N = 36, at: number[] = [], index: number[] = [];
  for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, fold = i % 2 ? 1 : 0.87; for (const [r, y] of [[0.158, 0.07], [0.29, -0.235]]) { const k = y < 0 ? fold : 1; at.push(Math.sin(a) * r * k, y, Math.cos(a) * r * 0.84 * k - 0.012); } }
  for (let i = 0; i < N; i++) { const a = i * 2; index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(index); g.computeVertexNormals();
  return g;
}

/** Eight counts each, one posture a beat. */
const PHRASES: readonly (readonly StanceName[])[] = [
  ['clasp', 'highV', 'clasp', 'lowV', 'clasp', 'tee', 'clasp', 'highV'],
  ['swayL', 'swayL', 'swayR', 'swayR', 'swayL', 'swayR', 'swayL', 'swayR'],
  ['punchL', 'ready', 'punchR', 'ready', 'punchL', 'punchR', 'punchL', 'punchR'],
  ['low', 'low', 'highV', 'highV', 'low', 'tee', 'low', 'highV'],
  ['kickR', 'ready', 'kickL', 'ready', 'kickR', 'ready', 'kickL', 'highV'],
];
const BEAT = 60 / 126;
export type SquadMode = 'watch' | 'cheer' | 'sign' | 'defense' | 'sorry' | 'show' | 'win';

export class CheerSquad extends Scene {
  mode: SquadMode = 'watch';
  private clock = 0;
  private hold = 0;
  private beat = -1;
  private readonly shapes = [pompon(), skirt()];
  private readonly spots: Spot[] = [];
  /** Told each beat while they dance, for the music. */
  onBeat: ((n: number) => void) | null = null;

  constructor(field: Field, private readonly ball: Spot) {
    super('liontree_cheer', field, 20);
    const skirts = paint(NAVY, 0.75, { side: THREE.DoubleSide }), tassels = [paint(GOLD, 0.45, { side: THREE.DoubleSide }), paint(WHITE, 0.45, { side: THREE.DoubleSide })];
    for (let i = 0; i < 12; i++) {
      const end = i < 6 ? 1 : -1, k = i % 6, u = (k < 3 ? -1 : 1) * (3.9 + (k % 3) * 1.45), man = k === 0 || k === 5;
      this.spots.push({ u, v: end * (HALF_L + 2.05) });
      const a = this.add(new Athlete(field, { id: `cheer_${i}`, kind: 'cheerleader', look: man ? kit(TEAMS.tritonYell, i, { top: GOLD }) : kit(TEAMS.tritonCheer, i, { scale: 0.96 }), at: this.spots[i], heading: end > 0 ? Math.PI : 0, fast: 5.5 }));
      const hang = (geometry: THREE.BufferGeometry, material: THREE.Material, bone: string, y: number): void => { const object = new THREE.Mesh(geometry, material); object.castShadow = bone !== 'hips'; object.raycast = () => {}; a.worn.push({ object, bone, x: 0, y, z: 0 }); };
      if (!man) hang(this.shapes[1], skirts, 'hips', 0);
      hang(this.shapes[0], tassels[0], 'fingersL', -0.03); hang(this.shapes[0], tassels[man ? 0 : 1], 'fingersR', -0.03);
    }
  }

  /** Cheers for a while, then goes back to watching. */
  react(mode: 'cheer' | 'sorry' | 'defense', seconds: number): void { if (this.mode === 'watch' || this.mode === 'cheer' || this.mode === 'sorry' || this.mode === 'defense') { this.mode = mode; this.hold = seconds; } }
  set(mode: SquadMode): void { if (mode === this.mode || (mode === 'watch' && this.hold > 0 && this.mode !== 'show' && this.mode !== 'win' && this.mode !== 'sign')) return; this.mode = mode; this.hold = 0; this.clock = 0; this.beat = -1; }

  /** Lines, a wedge, a ring and two columns, in turn. */
  private formation(i: number, part: number): Spot {
    const row = Math.floor(i / 4), col = i % 4;
    switch (part % 4) {
      case 0: return { u: (col - 1.5) * 1.9 + (row % 2) * 0.6, v: (row - 1) * 2 };
      case 1: { const side = i % 2 ? 1 : -1, back = Math.ceil(i / 2); return { u: side * back * 0.95, v: 3 - back * 1.05 }; }
      case 2: { const a = i / 12 * Math.PI * 2; return { u: Math.sin(a) * 3.4, v: Math.cos(a) * 3.4 }; }
      default: return { u: (i % 2 ? 1 : -1) * 1.7, v: (Math.floor(i / 2) - 2.5) * 1.5 };
    }
  }

  private pompons(on: boolean): void { for (const a of this.people) for (const w of a.worn) if (w.bone === 'fingersR') w.object.visible = on; }

  protected play(dt: number): void {
    this.clock += dt;
    if (this.hold > 0 && (this.hold -= dt) <= 0) this.mode = 'watch';
    const { mode, clock, people } = this, n = Math.floor(clock / BEAT), fresh = n !== this.beat, on = clock % BEAT / BEAT;
    this.beat = n;
    this.pompons(mode !== 'sign');
    if (mode === 'show' || mode === 'win') { this.dance(n, fresh, mode === 'win'); return; }
    people.forEach((a, i) => {
      const at = this.spots[i], home = a.distance(at) < 0.5;
      a.borne = false; a.fixed = null; a.watch = this.ball;
      a.go(at.u, at.v, 4.6);
      if (!home) { a.hold(null); a.pose = 'stand'; return; }
      a.pose = mode === 'sign' ? 'trident' : 'stand';
      if (mode === 'sign') a.hold(null);
      else if (mode === 'cheer') { a.hold((n + i) % 2 ? 'highV' : i % 3 ? 'punchR' : 'punchL'); if (fresh && (n + i) % 3 === 0) a.jump(0.24); } else if (mode === 'defense') { a.hold(n % 4 < 2 ? (n % 2 ? 'lowV' : 'highV') : 'clasp'); } else if (mode === 'sorry') a.hold('ready');
      else a.hold(Math.floor(clock / 5 + i * 0.13) % 3 === 0 ? (on < 0.5 ? 'clasp' : 'lowV') : 'ready');
    });
  }

  private dance(n: number, fresh: boolean, win: boolean): void {
    const { people } = this, bar = Math.floor(n / 8), count = n % 8, part = Math.floor(bar / 2), show = n % 96;
    // They face the seats on the far side of the court from the table.
    const lay = (across: number, ahead: number): Spot => ({ u: -ahead, v: across - (win ? 8 : 0) }), front = -Math.PI / 2;
    if (fresh) this.onBeat?.(n);
    // The last four bars out of twelve put three flyers up.
    const stunt = show >= 64;
    people.forEach((a, i) => {
      const trio = Math.floor(i / 3), role = i % 3;
      a.watch = null; a.pose = 'stand';
      if (!stunt) {
        a.borne = false;
        const f = this.formation(i, part), at = lay(f.u, f.v), away = a.distance(at);
        a.go(at.u, at.v, away > 4 ? 5 : 2.6);
        // Every other phrase ends in a turn on the spot.
        a.fixed = bar % 2 && count > 5 ? front + (n - bar * 8 - 5) * Math.PI * 0.66 : front;
        const phrase = PHRASES[bar % PHRASES.length], ripple = part % 4 === 2 ? i % 4 : 0;
        a.hold(away > 1.2 ? 'ready' : phrase[(count + ripple) % 8]);
        if (fresh && !a.airborne && count === 7 && away < 1) a.jump(0.3);
        return;
      }
      // Four groups of three: two hold, one stands on their hands.
      const { u, v } = lay((trio - 1.5) * 3, trio % 2 ? 0.8 : -0.8), lifted = Math.min(1, Math.max(0, (show - 68) / 3)) * Math.min(1, Math.max(0, (93 - show) / 2));
      if (role === 1) {
        a.go(u, v, 3); a.fixed = front;
        const want = lifted * 1.42;
        a.borne = want > 0 || a.h > 0.02;
        if (a.borne) a.h += (want - a.h) * 0.16;
        if (want === 0 && a.h < 0.05) { a.borne = false; a.h = 0; }
        a.hold(lifted > 0.2 ? 'aloft' : 'ready');
      } else {
        const s = role ? 1 : -1;
        a.borne = false; a.go(u, v + s * 0.42, 3); a.fixed = s > 0 ? Math.PI : 0; a.hold(lifted > 0.05 ? 'base' : 'clasp');
      }
    });
  }

  override dispose(): void { super.dispose(); for (const s of this.shapes) s.dispose(); }
}

export interface Benched { at: Spot; heading: number; look: Look; kind: LocalKind; /** Sits on a chair. Without one they pace beside it. */ seat?: number; pose?: PoseName; team: number }
/** Substitutes and coaches: on their chairs, up for a great shot, round the huddle, and off through the doors. */
export class Bench extends Scene {
  /** What each team is doing. */
  readonly doing: ['sit' | 'up' | 'off' | 'sign', 'sit' | 'up' | 'off' | 'sign'] = ['sit', 'sit'];
  private readonly sitting: boolean[] = [];
  private readonly glad = [0, 0];

  constructor(field: Field, private readonly members: readonly Benched[], private readonly doors: readonly [Spot, Spot], private readonly huddles: readonly [Spot, Spot], private readonly corner: Spot, private readonly ball: Spot) {
    super('liontree_bench', field, 20);
    for (const [i, m] of members.entries()) { const a = this.add(new Athlete(field, { id: `bench_${i}`, kind: m.kind, look: m.look, at: m.at, heading: m.heading, pose: m.seat === undefined ? m.pose ?? 'crossed' : 'sit', seat: m.seat })); a.fixed = m.heading; this.sitting.push(m.seat !== undefined); }
  }
  cheer(team: number, seconds: number): void { this.glad[team] = seconds; }

  protected play(dt: number): void {
    for (const t of [0, 1]) this.glad[t] = Math.max(0, this.glad[t] - dt);
    this.members.forEach((m, i) => {
      const a = this.people[i], { person } = a, doing = this.doing[m.team] === 'sit' && this.glad[m.team] > 0 && i % 4 ? 'up' : this.doing[m.team];
      if (!person) return;
      const set = (pose: PoseName): void => { a.pose = pose; a.who?.resting(pose); };
      if (doing !== 'off' && !this.sitting[i] && walkOn(a, this.corner, 2)) { a.fixed = null; return; }
      if (doing === 'sit') {
        if (m.seat === undefined) { const to = { u: m.at.u - 0.4, v: m.at.v + Math.sin(this.time * 0.2 + m.team) * 1.6 }; a.fixed = null; a.watch = this.ball; a.go(to.u, to.v, 1.1); set(Math.floor(this.time / 6 + m.team) % 3 ? 'crossed' : 'point'); } else if (!this.sitting[i]) {
          a.fixed = null; a.go(m.at.u, m.at.v, 2);
          if (a.distance(m.at) < 0.12) { a.stay(); a.fixed = m.heading; person.sit(m.seat); set('sit'); this.sitting[i] = true; }
        }
        return;
      }
      if (this.sitting[i]) { person.mount = null; this.sitting[i] = false; }
      if (doing === 'off') { a.watch = null; a.fixed = null; set('stand'); walkOff(a, this.corner, this.doors[m.team], 1.6 + (i % 5) * 0.13); } else if (m.seat === undefined && doing === 'up' && this.glad[m.team] <= 0) { const h = this.huddles[m.team]; a.watch = null; a.fixed = -Math.PI / 2; a.go(h.u + 0.15, h.v, 1.8); set('talk'); } else { a.fixed = m.heading; a.go(m.at.u - 0.45, m.at.v, 1.5); set(doing === 'sign' ? 'trident' : this.glad[m.team] > 0 ? 'cheer' : 'stand'); }
    });
    this.time += dt;
  }
  private time = 0;
}

const PIECES = 900;
/** Navy, gold and white paper that flutters down from the roof and lies on the floor. */
export class Confetti {
  readonly mesh: THREE.InstancedMesh;
  private readonly at = new Float32Array(PIECES * 5);
  private t = 0;
  private readonly m = new THREE.Matrix4(); private readonly q = new THREE.Quaternion(); private readonly e = new THREE.Euler(); private readonly p = new THREE.Vector3(); private readonly one = new THREE.Vector3(1, 1, 1);

  constructor() {
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.07, 0.045), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6 }), PIECES);
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.raycast = () => {};
    const colour = new THREE.Color();
    for (let i = 0; i < PIECES; i++) this.mesh.setColorAt(i, colour.setHex([GOLD, WHITE, 0x2f5f97, GOLD][i % 4]));
  }
  start(): void {
    this.t = 0; this.mesh.visible = true;
    for (let i = 0; i < PIECES; i++) this.at.set([(Math.random() - 0.5) * 17, 9 + Math.random() * 16, (Math.random() - 0.5) * 32, Math.random() * 6.28, 1.2 + Math.random() * 1.1], i * 5);
  }
  stop(): void { this.mesh.visible = false; }
  update(dt: number): void {
    if (!this.mesh.visible || this.t > 40) return;
    this.t += dt;
    const { at, m, q, e, p, one, t } = this;
    for (let i = 0; i < PIECES; i++) {
      const k = i * 5, floor = 0.02 + (i % 7) * 0.003, down = at[k + 1] <= floor;
      if (!down) { at[k + 1] = Math.max(floor, at[k + 1] - at[k + 4] * dt * 1.25); at[k] += Math.sin(t * 2.2 + at[k + 3]) * dt * 0.7; at[k + 2] += Math.cos(t * 1.8 + at[k + 3] * 2) * dt * 0.7; }
      e.set(down ? -Math.PI / 2 : t * 4 * at[k + 4] + at[k + 3], at[k + 3], down ? 0 : t * 3 + at[k + 3]);
      this.mesh.setMatrixAt(i, m.compose(p.set(at[k], at[k + 1], at[k + 2]), q.setFromEuler(e), one));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}
