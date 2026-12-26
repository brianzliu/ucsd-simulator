import * as THREE from 'three';
import { Person, type Mount } from '../../game/people/person';
import { createKitMaterial } from '../propKit';
import { OCEAN_Y, sampleElevation } from '../terrain';
import { peopleReady, showAt, unpickable, type Eye } from './cast';
import { HANG, moment, type Moment } from './flight';
import { createFlights, type Flight } from './flights';
import { BRAKE_LEFT, BRAKE_RIGHT, createFabricMaterial, createWing, harnessGeometry, LIMP } from './gliderMesh';

const UP = new THREE.Vector3(0, 1, 0);
/** Lines are a pixel wide on screen, so past this they would only draw a grey smear. */
const LINES_TO = 150;
/** A pilot this far off is a speck; the pose no longer needs refreshing. */
const POSE_TO = 170;
const KIT_COLORS = [0x23303f, 0x7d2430, 0x2c4d3c, 0x3a3d44, 0x1f4f86, 0x5a3c70];

/** Reclined in the harness, legs out ahead and hands at the brake toggles. */
class Crew {
  readonly tilt = new THREE.Group();
  readonly person: Person;
  private readonly offset = new THREE.Group();
  private readonly harness: THREE.Mesh;
  private readonly seat: Mount;
  private readonly walk: Mount;
  private due = 0;
  private posedX = NaN;
  private posedZ = NaN;

  constructor(id: string, index: number, kit: THREE.Material, private readonly ahead: number) {
    const color = KIT_COLORS[index % KIT_COLORS.length];
    this.person = unpickable(new Person(id, { bag: null, helmet: [0xf1f1ee, 0xd8392b, 0x2a62b8, 0x23262c][index % 4], headphones: null }));
    const k = 1 / this.person.body.mesh.scale.x;
    const hand = (s: 1 | -1) => ({ x: s * 0.29 * k, y: 1.66 * k, z: 0.16 * k, pitch: -2.6, roll: 0 });
    const hands = { L: hand(1), R: hand(-1) };
    this.seat = {
      hips: { x: 0, y: 0.74 * k, z: -0.12, pitch: -0.42, yaw: 0, roll: 0 },
      feet: { L: { x: 0.11, y: 0.5 * k, z: 0.78 * k, yaw: 0.1, pitch: -0.5 }, R: { x: -0.11, y: 0.47 * k, z: 0.8 * k, yaw: -0.1, pitch: -0.45 } }, hands,
    };
    this.walk = { hips: this.person.gait.hips, feet: {}, hands };
    this.harness = new THREE.Mesh(harnessGeometry(color, 0x1b1d21), kit);
    this.harness.castShadow = true;
    this.offset.add(this.person.group);
    this.tilt.add(this.offset);
  }

  /** `up` points from the pilot to the canopy; the body hangs in line with it. */
  fly(dt: number, m: Moment, up: THREE.Vector3, distance: number): void {
    const { person, tilt, offset } = this, x = m.x + Math.sin(m.yaw) * this.ahead, z = m.z + Math.cos(m.yaw) * this.ahead;
    // Tilting about the hang point keeps the person's own coordinates in the world, which the footwork relies on.
    tilt.position.set(m.x, m.y, m.z);
    offset.position.set(-m.x, -m.y, -m.z);
    if (m.afoot) tilt.quaternion.identity();
    else tilt.quaternion.setFromUnitVectors(UP, up);
    const y = m.y - HANG - this.ahead * 0.28;
    this.due += dt;
    if (distance < POSE_TO || !dt) {
      const wait = distance < 50 ? 0 : 0.1;
      if (this.due >= wait || !dt) {
        person.mount = m.afoot ? (m.fill > 0.04 ? this.walk : null) : this.seat;
        person.pose = 'stand';
        const step = Math.min(this.due, 0.25);
        person.update(step, x, y, z, m.yaw, sampleElevation, !m.afoot);
        // After a spell out of sight the body starts afresh here instead of dragging its feet across the gap.
        if (!(Math.hypot(x - this.posedX, z - this.posedZ) < 1 + step * 20)) {
          person.reset();
          for (let i = 0; i < 8; i++) person.update(0.25, x, y, z, m.yaw, sampleElevation, !m.afoot);
        }
        this.posedX = x;
        this.posedZ = z;
        person.attach(this.harness, 'hips', 0, 0, 0);
        this.due = 0;
        return;
      }
    }
    person.group.position.set(x, y, z);
    person.group.rotation.y = m.yaw;
  }

  settle(m: Moment, up: THREE.Vector3): void { for (let i = 0; i < 10; i++) this.fly(0.25, m, up, 0); }
}

interface Craft { flight: Flight; rig: THREE.Group; wing: THREE.Mesh; lines?: THREE.LineSegments; crew: Crew[]; now: Moment; late: Moment }

/** The canopies, hang gliders and their pilots. `skyline` follows the lowest wing, for people on the ground to watch. */
export class GliderTraffic {
  readonly group = new THREE.Group();
  readonly skyline = new THREE.Vector3();
  readonly fabric = createFabricMaterial();
  readonly cord = new THREE.LineBasicMaterial({ color: 0x2a2d33, transparent: true, opacity: 0.55 });
  private readonly kit = createKitMaterial(0.8, 0);
  private readonly craft: Craft[];
  private readonly up = new THREE.Vector3();
  private readonly side = new THREE.Vector3();
  private readonly ahead = new THREE.Vector3();
  private readonly basis = new THREE.Matrix4();

  constructor(private readonly eye: Eye) {
    this.group.name = 'coast_gliders';
    const crewed = peopleReady();
    this.craft = createFlights(sampleElevation, OCEAN_Y).map((flight, i) => {
      const { wing, lines } = createWing(flight, this.fabric, this.cord), rig = new THREE.Group();
      rig.name = `coast_${flight.wing}_${flight.id}`;
      wing.castShadow = true;
      rig.add(wing);
      if (lines) rig.add(lines);
      this.group.add(rig);
      const seats = !crewed || flight.wing === 'hang' ? [] : flight.wing === 'tandem' ? [0, 0.5] : [0];
      const crew = seats.map((ahead, k) => new Crew(`glider_${flight.id}_${k}`, i + k * 3, this.kit, ahead));
      for (const { tilt } of crew) this.group.add(tilt);
      return { flight, rig, wing, lines, crew, now: moment(), late: moment() };
    });
    eye.watchers.push(() => {
      for (const { now, lines, crew } of this.craft) {
        const distance = eye.distance(now);
        if (lines) lines.visible = distance < LINES_TO;
        for (const { person } of crew) showAt(person, distance);
      }
    });
    this.update(0, 0);
    for (const { crew, late } of this.craft) for (const member of crew) member.settle(late, this.up.set(late.ux, late.uy, late.uz));
  }

  update(t: number, dt: number): void {
    const { up, side, ahead } = this;
    for (const { flight, rig, wing, lines, crew, now, late } of this.craft) {
      const time = t + flight.phase;
      flight.track.at(time, now);
      // The body answers the wing a beat later, so it swings to the outside as a turn begins.
      flight.track.at(time - 0.45, late);
      up.set(now.ux, now.uy, now.uz);
      ahead.set(Math.sin(now.yaw), 0, Math.cos(now.yaw));
      // Rough air: a slow nod and a smaller roll, different for every wing.
      const calm = now.fill, bob = Math.sin(time * 1.13 + flight.phase) * 0.6 + Math.sin(time * 2.31) * 0.4;
      up.addScaledVector(ahead, bob * 0.028 * calm).addScaledVector(side.crossVectors(UP, ahead), Math.sin(time * 0.87 + 2) * 0.022 * calm).normalize();
      // Built from the level sideways axis, which still exists when the canopy lies straight behind the pilot.
      side.crossVectors(UP, ahead);
      side.addScaledVector(up, -side.dot(up)).normalize();
      ahead.crossVectors(side, up);
      rig.matrixAutoUpdate = false;
      rig.matrix.copy(this.basis.makeBasis(side, up, ahead)).setPosition(now.x, now.y, now.z);
      rig.matrixWorldNeedsUpdate = true;
      const distance = this.eye.distance(now);
      if (lines) {
        const limp = 1 - Math.min(1, Math.max(0, (now.fill - 0.15) / 0.75)), pose = wing.morphTargetInfluences!;
        pose[LIMP] = limp;
        // Inside brake holds a turn; both come down to flare just above the grass.
        const flare = now.afoot || limp > 0 ? 0 : Math.max(0, 1 - (now.y - HANG - sampleElevation(now.x, now.z)) / 1.6);
        pose[BRAKE_LEFT] = Math.min(1, 0.12 + Math.max(0, now.turn) * 1.4 + flare);
        pose[BRAKE_RIGHT] = Math.min(1, 0.12 + Math.max(0, -now.turn) * 1.4 + flare);
        lines.morphTargetInfluences![LIMP] = limp;
      }
      up.set(late.ux, late.uy, late.uz);
      // Position comes from the present, lean from a moment ago.
      late.x = now.x; late.y = now.y; late.z = now.z; late.yaw = now.yaw; late.afoot = now.afoot; late.fill = now.fill;
      for (const member of crew) member.fly(dt, late, up, distance);
      if (flight.id === 'green') this.skyline.set(now.x, now.y, now.z);
    }
  }
}
