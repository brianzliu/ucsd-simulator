/** What every match and pastime shares: people who exist only while somebody is near, and pictures at a rate that falls with distance. */
import * as THREE from 'three';
import { drawn } from '../../engine/quality';
import { seededRandom } from '../../game/people/wardrobe';
import { type Athlete, type Ball, type Field } from './athlete';

export abstract class Scene {
  readonly group = new THREE.Group();
  readonly people: Athlete[] = [];
  readonly balls: Ball[] = [];
  protected readonly random: () => number;
  /** Half the width and length of what the scene keeps clear of passers-by. */
  ground: readonly [u: number, v: number];
  private born = 0;
  private live = false;

  /** `reach` is how far the scene spreads from its middle, in metres. */
  constructor(readonly name: string, readonly field: Field, readonly reach: number) {
    this.group.name = `campus_life_${name}`;
    this.group.visible = false;
    this.ground = [reach, reach];
    this.random = seededRandom(name);
  }

  protected chance(p: number): boolean { return this.random() < p; }
  protected pick<T>(items: readonly T[]): T { return items[Math.floor(this.random() * items.length)]; }
  protected between(a: number, b: number): number { return a + (b - a) * this.random(); }
  protected add<A extends Athlete>(athlete: A): A { this.people.push(athlete); return athlete; }

  /** One step of the game itself. */
  protected abstract play(dt: number): void;
  /** Last touches before the picture, such as a ball in a hand. */
  protected dress(_dt: number): void {}

  /** `distance` measures from the camera to a point on the ground. */
  update(dt: number, distance: (x: number, z: number) => number): void {
    const { field, group, people } = this, away = distance(field.x, field.z) - this.reach, seen = drawn.quality.peopleMeters;
    const near = away < seen;
    if (near !== this.live) {
      this.live = group.visible = near;
      for (const { who } of people) if (who) who.present = near;
    }
    if (!near) return;
    // Bodies are made two at a time, so walking up to a pitch does not stop the picture.
    for (let n = 0; n < 2 && this.born < people.length; n++) people[this.born++].embody(group);
    const paused = people.some((a) => a.talking);
    if (!paused) this.play(dt);
    for (const a of people) {
      if (paused) a.motion.update(dt); else a.step(dt);
    }
    if (!paused) for (const ball of this.balls) ball.step(dt);
    for (const a of people) {
      if (!a.person) continue;
      const d = distance(field.worldX(a.u, a.v), field.worldZ(a.u, a.v));
      a.due += dt;
      const every = d < 30 ? 0 : d < 70 ? 1 / 40 : d < 130 ? 1 / 24 : 1 / 12;
      if (a.due < every) continue;
      a.show(d);
      a.draw(Math.min(a.due, 0.2));
      a.due = 0;
    }
    this.dress(dt);
    for (const ball of this.balls) ball.draw(dt);
  }

  dispose(): void { for (const a of this.people) a.dispose(); }
}
