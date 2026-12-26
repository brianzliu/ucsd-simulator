/** Kitchen fittings for the two dining halls. Everything faces along its `yaw`, towards whoever uses it. */
import { seededRandom } from '../../game/people/wardrobe';
import type { PartKit } from '../../world/propKit';
import { DARK, Furniture } from '../furniture';

const STEEL = 0xa9adaf, SHINE = 0xc2c6c8, SHADOW = 0x5d6264;
/** What lies in the pans, by kind of kitchen. */
export const FOOD = {
  salad: [0x5e7f3a, 0xa8412f, 0xc98436, 0x7f9a4f, 0xd4c39a, 0x7b3f55, 0xb9ab4a, 0x43602f],
  grill: [0x7a4327, 0xa8643a, 0xc9a45c, 0x5b6b35, 0x8a3a22, 0xd1bb8c],
  noodles: [0xd6bf86, 0x8d4e2c, 0x6d8a45, 0xb0532f, 0xe2d6b8, 0x4a3a2a],
  poke: [0xc4664c, 0xd98f62, 0x7fa05a, 0xe0d5bd, 0x9a4a63, 0x3d5a3c],
} as const;

export class Cookware {
  constructor(readonly on: Furniture) {}

  /** A cabinet of steel with a splash behind it. Everything along the wall of a kitchen stands on one of these. */
  private body(k: PartKit, w: number, d = 0.8): PartKit {
    return k.box(w, 0.78, d - 0.06, 0, 0.51, 0, STEEL).box(w, 0.03, d, 0, 0.915, 0, SHINE).box(w - 0.04, 0.1, d - 0.16, 0, 0.06, 0, DARK).box(w, 0.6, 0.03, 0, 1.22, -d / 2 + 0.02, SHINE);
  }
  private stand(x: number, y: number, z: number, yaw: number, w: number, h: number, d: number): void {
    this.on.room.ground(x, y, z, w, d, yaw);
    this.on.room.solidAt(x, y, z, yaw, w, h, d, { tag: 'furniture' });
  }
  /** Six burners with pots. */
  range(x: number, z: number, yaw: number, y = 0): void {
    this.on.make('range', (k) => {
      this.body(k, 1.2).box(1.08, 0.42, 0.02, 0, 0.42, 0.375, SHADOW).box(0.9, 0.03, 0.04, 0, 0.66, 0.4, SHINE).box(1.14, 0.03, 0.66, 0, 0.945, 0.02, 0x25282a);
      for (let i = 0; i < 6; i++) k.post(0.02, 0.02, 0.03, -0.5 + i * 0.2, 0.76, 0.38, 0x8a3226, 8);
      k.post(0.17, 0.17, 0.24, -0.36, 0.96, -0.12, SHINE, 16).post(0.155, 0.155, 0.012, -0.36, 1.195, -0.12, 0x8a4b26, 16).post(0.13, 0.13, 0.17, 0.02, 0.96, -0.12, SHINE, 14).post(0.19, 0.12, 0.06, 0.38, 0.96, 0.14, 0x34373a, 16).box(0.03, 0.02, 0.24, 0.38, 1.0, 0.42, 0x34373a);
    }, x, y, z, yaw);
    this.stand(x, y, z, yaw, 1.2, 1.5, 0.8);
  }
  /** Flat grill with food on it. */
  griddle(x: number, z: number, yaw: number, y = 0): void {
    this.on.make('griddle', (k) => {
      this.body(k, 1.4).box(1.28, 0.05, 0.64, 0, 0.95, 0.02, 0x2b2c2d);
      const random = seededRandom('griddle');
      for (let i = 0; i < 14; i++) k.post(0.055, 0.06, 0.022, -0.54 + (i % 7) * 0.18, 0.976, i < 7 ? -0.12 : 0.13, [0x7a3f24, 0x9a5c30, 0xc79a52][Math.floor(random() * 3)], 10);
    }, x, y, z, yaw);
    this.stand(x, y, z, yaw, 1.4, 1.5, 0.8);
  }
  /** Worktop with boards, jars and a rail of ladles. */
  bench(x: number, z: number, yaw: number, w = 1.6, y = 0): void {
    this.on.make(`bench${w}`, (k) => {
      this.body(k, w).box(0.42, 0.025, 0.3, -w * 0.2, 0.945, 0.08, 0xb98f5a).post(0.09, 0.09, 0.02, -w * 0.2, 0.96, 0.08, 0x6f8c40, 10).box(w - 0.1, 0.025, 0.24, 0, 1.52, -0.26, SHINE);
      for (let i = 0; i < Math.floor(w / 0.24); i++) k.post(0.05, 0.05, 0.13 + (i % 3) * 0.03, -w / 2 + 0.17 + i * 0.24, 1.533, -0.26, [0xb9ab84, 0x8c4b2f, 0x5f7446, 0xcfc6b2][i % 4], 10);
      for (let i = 0; i < 4; i++) k.box(0.02, 0.24, 0.012, w * 0.12 + i * 0.1, 1.36, -0.34, SHADOW);
      k.box(0.3, 0.13, 0.24, w * 0.28, 0.995, 0.05, SHINE).box(0.26, 0.01, 0.2, w * 0.28, 1.062, 0.05, 0x8fa553);
    }, x, y, z, yaw);
    this.stand(x, y, z, yaw, w, 1.6, 0.8);
  }
  /** Two ovens, one on the other. */
  ovens(x: number, z: number, yaw: number, y = 0): void {
    this.on.make('ovens', (k) => {
      k.box(0.95, 1.8, 0.85, 0, 1, 0, STEEL).box(0.8, 0.1, 0.7, 0, 0.05, 0, DARK);
      for (const h of [0.55, 1.4]) k.box(0.66, 0.6, 0.02, -0.08, h, 0.43, SHADOW).box(0.52, 0.42, 0.02, -0.08, h, 0.437, 0x3a2414).box(0.03, 0.5, 0.05, 0.27, h, 0.45, SHINE).box(0.12, 0.6, 0.02, 0.38, h, 0.43, DARK);
    }, x, y, z, yaw);
    this.stand(x, y, z, yaw, 0.95, 1.9, 0.85);
  }
  /** Extraction hood hanging over a range, its lower edge at `low`, with a duct up to `top`. */
  hood(x: number, z: number, yaw: number, w: number, low: number, top: number): void {
    this.on.make(`hood${w}_${low}_${top}`, (k) => k.box(w, 0.42, 1.1, 0, low + 0.21, 0, STEEL).box(w - 0.1, 0.02, 1, 0, low - 0.005, 0, SHADOW).box(w + 0.02, 0.05, 1.12, 0, low + 0.03, 0, SHINE).box(w * 0.5, 0.2, 0.7, 0, low + 0.52, 0, STEEL).box(0.42, top - low - 0.6, 0.42, 0, (top + low + 0.6) / 2, 0, SHADOW), x, 0, z, yaw);
  }
  /** Tall fridge with glass doors, full of bottles. */
  cooler(x: number, z: number, yaw: number, y = 0): void {
    this.on.make('cooler', (k) => {
      const random = seededRandom('cooler');
      k.box(1.3, 1.95, 0.04, 0, 1, -0.36, 0xdcdfdd).box(1.3, 0.16, 0.72, 0, 0.08, 0, 0x33383b).box(1.3, 0.16, 0.72, 0, 1.93, 0, 0x33383b);
      for (const s of [-0.63, 0, 0.63]) k.box(0.04, 1.7, 0.72, s, 1, 0, 0x33383b);
      for (let r = 0; r < 4; r++) {
        k.box(1.24, 0.02, 0.6, 0, 0.28 + r * 0.39, -0.02, 0xc9cdcc);
        for (let i = 0; i < 12; i++) k.post(0.036, 0.04, 0.2 + (i % 4 > 1 ? 0.05 : 0), -0.55 + i * 0.1, 0.29 + r * 0.39, 0.2, [0x9b4a34, 0x557a3c, 0xc18a3a, 0x3f6a80, 0xd6d2c4, 0x7a4a6a][Math.floor(random() * 6)], 7);
      }
    }, x, y, z, yaw);
    this.stand(x, y, z, yaw, 1.3, 2, 0.72);
  }
  /** Pans of food let into a counter whose top is at `top`, under a glass guard. Guests are on the +z side. */
  pans(x: number, z: number, yaw: number, w: number, top: number, food: readonly number[], y = 0): void {
    this.on.make(`pans${w}_${top}_${food[0]}`, (k) => {
      const n = Math.round(w / 0.34), step = w / n, random = seededRandom(`pans${food[0]}`);
      k.box(w, 0.012, 0.58, 0, top + 0.006, -0.08, SHINE);
      for (let i = 0; i < n; i++) for (const row of [0, 1]) {
        const u = -w / 2 + (i + 0.5) * step, v = -0.22 + row * 0.28, colour = food[(i * 2 + row) % food.length];
        k.box(step - 0.04, 0.02, 0.24, u, top + 0.016, v, SHADOW);
        for (let j = 0; j < 7; j++) k.box(0.05 + random() * 0.05, 0.03 + random() * 0.03, 0.05 + random() * 0.04, u + (random() - 0.5) * (step - 0.13), top + 0.03, v + (random() - 0.5) * 0.14, colour, random() * 0.8);
      }
      for (const s of [-w / 2 + 0.03, 0, w / 2 - 0.03]) k.box(0.025, 0.42, 0.025, s, top + 0.21, 0.24, SHINE);
      k.box(w, 0.025, 0.3, 0, top + 0.43, 0.12, SHINE);
    }, x, y, z, yaw);
  }
  /** Stack of trays and a caddy of cutlery. */
  trays(x: number, y: number, z: number, yaw: number): void {
    this.on.make('trays', (k) => { for (let i = 0; i < 9; i++) k.box(0.42, 0.012, 0.32, (i % 3 - 1) * 0.004, 0.008 + i * 0.02, 0, i % 2 ? 0x5b4736 : 0x6b5542); k.box(0.3, 0.16, 0.2, 0.45, 0.08, 0, SHINE); for (let i = 0; i < 9; i++) k.box(0.012, 0.13, 0.012, 0.35 + (i % 3) * 0.1, 0.2, -0.05 + Math.floor(i / 3) * 0.05, 0xdfe2e2); }, x, y, z, yaw);
  }
  /** Drinks fountain on a counter. */
  fountain(x: number, y: number, z: number, yaw: number): void {
    this.on.make('fountain', (k) => { k.box(0.8, 0.72, 0.4, 0, 0.36, -0.1, SHADOW).box(0.76, 0.24, 0.02, 0, 0.58, 0.11, 0xdcd7c8).box(0.78, 0.03, 0.26, 0, 0.02, 0.18, SHINE); for (let i = 0; i < 6; i++) k.box(0.08, 0.1, 0.012, -0.3 + i * 0.12, 0.6, 0.125, [0x9b4334, 0xb98235, 0x4c7545, 0x3f6a86, 0x7f7a70, 0xcfc9ba][i]).post(0.014, 0.014, 0.08, -0.3 + i * 0.12, 0.36, 0.14, DARK, 6); }, x, y, z, yaw);
  }
  /** Espresso machine; the barista stands on its -z side. */
  espresso(x: number, y: number, z: number, yaw: number, body = 0xb9442f): void {
    this.on.make(`espresso${body}`, (k) => { k.box(0.8, 0.3, 0.5, 0, 0.27, 0, body).box(0.84, 0.05, 0.54, 0, 0.44, 0, SHINE).box(0.76, 0.06, 0.48, 0, 0.05, 0, SHADOW); for (const s of [-0.22, 0.22]) k.post(0.045, 0.045, 0.05, s, 0.15, -0.2, DARK, 12).box(0.03, 0.03, 0.16, s, 0.17, -0.3, DARK); for (let i = 0; i < 6; i++) k.post(0.035, 0.028, 0.06, -0.3 + i * 0.12, 0.465, 0, 0xe6e0d2, 10); }, x, y, z, yaw);
  }
  till(x: number, y: number, z: number, yaw: number): void {
    this.on.make('till', (k) => k.box(0.34, 0.26, 0.02, 0, 0.27, 0, DARK, 0.35).box(0.31, 0.22, 0.004, 0, 0.268, -0.014, 0x7fa3b5, 0.35).post(0.03, 0.09, 0.14, 0, 0, 0.02, DARK, 10).box(0.09, 0.16, 0.05, 0.3, 0.09, 0.08, DARK, -0.4), x, y, z, yaw);
  }
}
