/** A full house: a few baked bodies drawn many times, sitting until something happens on the floor. */
import * as THREE from 'three';
import { drawn } from '../../engine/quality';
import { FigureBatch, bakeFigure, figureMaterial, type FigureUniforms } from '../../game/people/figures';
import { seededRandom } from '../../game/people/wardrobe';
import { CARDINAL, GOLD, NAVY, USC_GOLD, WHITE } from '../../world/campusLife/kits';
import type { Seat } from './hall';

const BODIES = ['white_m2', 'white_f1', 'east_m1', 'east_f1', 'hisp_m1', 'black_f2', 'south_m2', 'hisp_f1'];
const HOME = [NAVY, GOLD, NAVY, GOLD, WHITE, 0x2f5f97, 0x6d7480, 0x24262b], AWAY = [CARDINAL, CARDINAL, USC_GOLD, CARDINAL, 0x5f0f18, WHITE], TROUSERS = [0x2b3348, 0x1d1f24, 0x4d5563, 0x8a7a60, 0x3a4a66];
/** The block behind the visitors' bench. */
export const VISITORS = 4;

export class Stands {
  readonly group = new THREE.Group();
  private readonly sides: { uniforms: FigureUniforms; material: THREE.Material; mood: number; wish: number; hold: number }[] = [];
  private readonly batches: FigureBatch[] = [];
  private readonly shapes: THREE.BufferGeometry[] = [];
  readonly count: number;

  constructor(seats: readonly Seat[], taken: (seat: Seat) => boolean) {
    const random = seededRandom('full house'), full = { light: 0.5, balanced: 0.86, full: 0.95 }[drawn.level], groups = [0, 1].map(() => BODIES.map((): Seat[] => []));
    let count = 0;
    for (const seat of seats) {
      if (seat.aisle || taken(seat) || random() > full * (seat.row > 13 ? 0.82 : 1)) continue;
      groups[seat.section === VISITORS ? 1 : 0][Math.floor(random() * BODIES.length)].push(seat); count++;
    }
    this.count = count;
    for (const _ of groups) {
      const { material, uniforms } = figureMaterial();
      material.defines = { ...material.defines, FIGURE_OTHER: '', FIGURE_SIGN: '' };
      material.customProgramCacheKey = () => 'figure_seated';
      uniforms.clap.value = 1;
      this.sides.push({ uniforms, material, mood: 0, wish: 0, hold: 0 });
    }
    BODIES.forEach((template, b) => {
      const shape = bakeFigure({ template, bag: null, cap: null, glasses: false }, {
        cell: 0.075, head: 0.021,
        pose: (p) => { p.pose = 'sit'; p.sit(0.45); },
        other: (p) => { p.mount = null; p.pose = 'cheer'; },
        sign: (p) => { p.mount = null; p.pose = 'trident'; },
      });
      shape.geometry.boundingSphere = null;
      this.shapes.push(shape.geometry);
      groups.forEach((bodies, side) => {
        const list = bodies[b];
        if (!list.length) return;
        const batch = new FigureBatch(shape, this.sides[side].material, list.length), tops = side ? AWAY : HOME;
        list.forEach((seat, i) => {
          batch.dress(i, tops[Math.floor(random() * tops.length)], TROUSERS[Math.floor(random() * TROUSERS.length)], null, random(), 0.75 + random() * 0.25);
          batch.place(i, seat.x, seat.y, seat.z, seat.yaw + (random() - 0.5) * 0.3, 0.95 + random() * 0.1);
        });
        batch.commit(list.length);
        batch.mesh.receiveShadow = false;
        this.batches.push(batch);
        this.group.add(batch.mesh);
      });
    });
  }

  /** Gets one side to its feet. 1 is everybody. */
  rouse(side: number, strength: number, seconds: number): void { const s = this.sides[side]; s.wish = Math.max(s.wish, strength); s.hold = Math.max(s.hold, seconds); }

  /** The home side holds up its hand sign for a free throw. */
  signing = false;

  update(dt: number, time: number): void {
    for (const s of this.sides) {
      if ((s.hold -= dt) < 0) s.wish = 0.1;
      s.mood += (s.wish - s.mood) * (1 - Math.exp(-(s.wish > s.mood ? 5 : 1.6) * dt));
      s.uniforms.cheer.value = s.mood; s.uniforms.sign.value += ((this.signing && s === this.sides[0] ? 0.62 : 0) - s.uniforms.sign.value) * (1 - Math.exp(-3 * dt)); s.uniforms.time.value = time;
    }
  }

  dispose(): void { for (const b of this.batches) b.dispose(); for (const g of this.shapes) g.dispose(); for (const s of this.sides) s.material.dispose(); }
}
