import type * as THREE from 'three';
import type { Site, Vec3 } from '../../sio/kit';
import { asl, type Massing } from './massing';

/*
 * The 2010s gateway into the Douglas courtyard, from Swinerton's photograph: four white bridges with coloured glass
 * over a yellow frame two storeys high, and a white perforated stair with a yellow lining up to the first gallery.
 */
const [U0, U1, V0, V1] = [28.9, 35.1, -14.4, -12.1];
const FLOOR = -8.85, STOREY = 2.6;
const STAIR = { foot: 27.6, top: 22.7, v0: -17.05, v1: -15.65 } as const;
const PANES = [0xcfe37a, 0xe7e58c, 0xbfe0dc, 0x9ed3dd, 0x78c5d4, 0x57b7cf];

export const DOUGLAS_FRONT = {
  gaps: [{ u: 21.75, v: V0, y: FLOOR + STOREY, r: 0.85 }],
  build(site: Site, plan: Massing, { concrete }: { concrete: THREE.Material; pipe: THREE.Material; paint: THREE.Material }) {
    const white = site.m.plain(0xf3f3ef, 0.45), yellow = site.m.plain(0xffdc1e, 0.5), black = site.m.plain(0x26282a, 0.5), steel = site.m.plain(0xaeb3b5, 0.4, 0.6);
    const point = (u: number, y: number, v: number): Vec3 => { const [x, z] = plan.at(u, v); return [x, asl(y), z]; };

    for (let k = 2; k <= 5; k++) {
      const y = FLOOR + STOREY * k;
      plan.box(white, [U0, U1, V0, V1], [y - 0.34, y], true, true);
      for (const v of [V0 + 0.03, V1 - 0.03]) {
        const n = PANES.length, w = (U1 - U0) / n;
        for (let i = 0; i < n; i++) {
          const tint = site.m.plain(PANES[(i + (k % 2 ? 0 : 1)) % n], 0.2, 0.1);
          plan.box(tint, [U0 + w * i + 0.02, U0 + w * (i + 1) - 0.02, v - 0.012, v + 0.012], [y - 0.05, y + 1.1]);
        }
        plan.box(steel, [U0, U1, v - 0.03, v + 0.03], [y + 1.1, y + 1.14]);
        plan.collide([U0, U1, v - 0.06, v + 0.06], [y, y + 1.15]);
      }
    }
    // The frame stands a little proud of the galleries on both sides.
    const head = FLOOR + STOREY * 2 - 0.4, g = plan.ground(32, -13.4), front = V0 - 0.18, back = V1 + 0.2;
    plan.box(yellow, [U1 - 0.34, U1, front, back], [g - 0.4, head], true);
    plan.box(yellow, [U0, U0 + 0.12, front, back], [g - 0.4, head], true);
    plan.box(yellow, [U0, U1, front, back], [head - 0.12, head]);
    for (const [a, b] of [[U0 - 0.05, U0 + 0.03], [U1 - 0.03, U1 + 0.05]]) plan.box(black, [a, b, front - 0.03, front + 0.05], [g - 0.4, head + 0.1]);
    plan.box(black, [U0 - 0.05, U1 + 0.05, front - 0.03, front + 0.05], [head - 0.02, head + 0.1]);
    const inward = plan.yaw - Math.PI / 2, [dx, dy, dz] = point(U1 - 0.37, g + 1.9, V0 + 0.45);
    // Letters run up the jamb, as in the photograph.
    site.text('DOUGLAS', dx, dy, dz, inward, 0.62, '#c39c00', '800 100px Helvetica, Arial, sans-serif');
    site.batch.group.children[site.batch.group.children.length - 1]?.rotateZ(Math.PI / 2);
    const [bx, by, bz] = point(U1 - 0.03, g + 2.1, V1 + 2.4);
    site.text('WE ARE\nBOLD &\nADVENTUROUS\nIN OUR THINKING', bx, by, bz, inward, 0.34, '#2f2c2a');

    // Stair from the court to the first gallery.
    const top = FLOOR + STOREY, foot = plan.ground(STAIR.foot, (STAIR.v0 + STAIR.v1) / 2), middle = (STAIR.v0 + STAIR.v1) / 2;
    const steps = 16;
    for (let i = 0; i < steps; i++) {
      const at = (t: number) => STAIR.foot + (STAIR.top - STAIR.foot) * t / steps, y = foot + (top - foot) * (i + 1) / steps;
      plan.box(concrete, [at(i + 1) - 0.02, at(i), STAIR.v0, STAIR.v1], [y - 0.26, y]);
    }
    site.ramp(point(STAIR.foot, foot, middle), point(STAIR.top, top, middle), STAIR.v1 - STAIR.v0 - 0.1);
    plan.box(concrete, [20.9, STAIR.top, STAIR.v0, V0], [top - 0.25, top], true, true);
    for (const [v, out] of [[STAIR.v0, -1], [STAIR.v1, 1]] as const) {
      const panel = (material: THREE.Material, offset: number, lift: number) => {
        const at = v + out * offset;
        site.faces(material, [[point(STAIR.foot + 0.3, foot - 0.2, at), point(STAIR.foot + 0.3, foot + 1.05, at), point(STAIR.foot, foot + 1.12 + lift, at), point(STAIR.top, top + 1.12 + lift, at), point(20.9, top + 1.12 + lift, at),
          point(20.9, top - 0.42, at), point(STAIR.top + 0.3, top - 0.42, at), point(STAIR.foot - 0.6, foot - 0.2, at)]]);
      };
      if (out > 0) {
        // The side next to the gallery ends where people step off.
        const at = v + 0.05;
        for (const [material, o] of [[white, 0.05], [yellow, 0]] as const) site.faces(material, [[point(STAIR.foot + 0.3, foot - 0.2, at + o), point(STAIR.foot + 0.3, foot + 1.05, at + o), point(STAIR.top, top + 1.12, at + o), point(STAIR.top, top - 0.42, at + o), point(STAIR.foot - 0.6, foot - 0.2, at + o)]]);
      } else { panel(white, 0.06, 0); panel(yellow, 0.01, -0.02); }
      const parts = 4;
      for (let i = 0; i < parts; i++) {
        const a = STAIR.foot + (STAIR.top - STAIR.foot) * i / parts, b = STAIR.foot + (STAIR.top - STAIR.foot) * (i + 1) / parts;
        plan.collide([b, a, v - 0.06, v + 0.06], [foot + (top - foot) * i / parts - 0.4, foot + (top - foot) * (i + 1) / parts + 1.1]);
      }
      const rail = v - out * 0.12;
      site.beam(steel, point(STAIR.foot + 0.4, foot + 0.9, rail), point(STAIR.top, top + 0.9, rail), 0.045);
    }
    plan.box(white, [20.84, 20.96, STAIR.v0, V0], [top - 0.42, top + 1.12], true);
    plan.collide([20.9, STAIR.top, STAIR.v0 - 0.06, STAIR.v0 + 0.06], [top, top + 1.12]);
    // Rows of holes in the outer panel.
    for (let i = 0; i < 46; i++) for (let j = 0; j < 5; j++) {
      if ((i * 7 + j * 3) % 5 === 0 || j > 1 + ((i * 5) % 4)) continue;
      const t = (i + (j % 2) / 2) / 46, u = STAIR.foot - 0.2 + (STAIR.top - STAIR.foot) * t, y = foot + (top - foot) * t + 0.92 - j * 0.17;
      plan.box(black, [u - 0.035, u + 0.035, STAIR.v0 - 0.075, STAIR.v0 - 0.062], [y - 0.035, y + 0.035]);
    }
    const [cx, cz] = plan.at(21.8, -16.1);
    site.column(steel, cx, cz, asl(foot - 0.5), asl(top - 0.25), 0.42, true);
  },
};
