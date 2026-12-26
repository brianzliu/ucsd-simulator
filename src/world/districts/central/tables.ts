import type { CentralSite, Vec3 } from './kit';

/** Round cafe table with four chairs and, given a colour, an open or folded umbrella. */
export function table(s: CentralSite, x: number, y: number, z: number, o: { color?: number; folded?: boolean; dark?: boolean }) {
  const metal = o.dark ? s.c.dark : s.materials.plain(0xe4e2da, 0.6, 0.1);
  s.column(metal, x, z, 0.55, y + 0.7, y + 0.74);
  s.column(metal, x, z, 0.03, y, o.color === undefined ? y + 0.72 : y + 2.6);
  if (o.color !== undefined) {
    const cloth = s.materials.plain(o.color, 0.85), r = o.folded ? 0.17 : 1.25, low = o.folded ? y + 1.35 : y + 2.1, top = o.folded ? y + 2.55 : y + 2.55;
    const rim = Array.from({ length: 8 }, (_, i): Vec3 => [x + r * Math.cos(i * Math.PI / 4), low, z + r * Math.sin(i * Math.PI / 4)]);
    rim.forEach((p, i) => s.plate(cloth, [p, rim[(i + 1) % 8], [x, top, z]], 0.03));
  }
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + 0.4, cos = Math.cos(a), sin = Math.sin(a), cx = x + cos * 1.05, cz = z + sin * 1.05;
    s.turned(metal, cx, cz, 0.42, 0.42, y + 0.42, y + 0.46, -a);
    s.turned(metal, cx + cos * 0.2, cz + sin * 0.2, 0.04, 0.42, y + 0.55, y + 0.84, -a);
    for (const [u, v, h] of [[0.2, 0.19, 0.84], [0.2, -0.19, 0.84], [-0.18, 0.19, 0.42], [-0.18, -0.19, 0.42]] as const) {
      s.turned(metal, cx + cos * u - sin * v, cz + sin * u + cos * v, 0.035, 0.035, y, y + h, -a);
    }
  }
  s.solid([x - 0.5, x + 0.5, z - 0.5, z + 0.5], y - 0.2, y + 0.75);
}
