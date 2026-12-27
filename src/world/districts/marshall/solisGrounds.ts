import type { Site } from '../sio/kit';
import { groundAsl } from '../sio/kit';
import { parkBikes } from './bikes';

/** Plaza west of Solis Hall, from a photograph and the aerial: bicycles on the wall, a flyer pillar and a square concrete bed. */
export function solisGrounds(site: Site): void {
  const { m } = site, concrete = site.tone(0xb9b3a5), rail = m.plain(0x26282a, 0.5, 0.4);
  parkBikes(site, [{ x: -209.25, z: 24.4, yaw: Math.PI / 2, parked: [0, 1, 3, 4, 6] }, { x: -209.25, z: 34.9, yaw: Math.PI / 2, parked: [1, 2, 5] }]);

  // Concrete pillar for flyers with the college name at its head, and a short post beside it. The flyers are plain sheets.
  const [kx, kz] = [-212.9, 23.1], g = groundAsl(kx, kz), board = m.plain(0x5c625c, 0.8);
  site.box(concrete, kx, kz, g - 0.4, g + 2.2, 0.95, 0.36, 0, true);
  site.box(concrete, kx - 0.85, kz - 0.35, g - 0.3, g + 0.62, 0.34, 0.34, 0, true);
  const sheets = [0xf2efe6, 0xe9d36a, 0xd7e3ea, 0xe6a78f, 0xbcd3a8].map((color) => m.plain(color, 0.9));
  for (const side of [-1, 1]) {
    site.box(board, kx, kz + side * 0.185, g + 0.5, g + 2.14, 0.8, 0.012);
    site.text('Thurgood Marshall\nCollege', kx, g + 1.98, kz + side * 0.2, side > 0 ? 0 : Math.PI, 0.085, '#e8e6dc');
    for (let i = 0; i < 12; i++) {
      const u = ((i % 3) - 1) * 0.25 + ((i * 7 + side) % 3 - 1) * 0.02, y = g + 0.55 + Math.floor(i / 3) * 0.33 + ((i * 5 + side + 1) % 4) * 0.02;
      site.box(sheets[(i * 3 + side + 1) % sheets.length], kx + u, kz + side * 0.197, y, y + 0.27, 0.2, 0.012);
    }
  }

  // Concrete box at the edge of the lawn, open on one side.
  const [px, pz] = [-217.5, 14.7], low = groundAsl(px, pz);
  for (const [dx, dz, w, d] of [[-0.45, 0, 0.12, 1.1], [0.45, 0, 0.12, 1.1], [0, 0.5, 0.8, 0.12]]) site.box(concrete, px + dx, pz + dz, low - 0.3, low + 0.92, w, d, 0, true);
  site.box(concrete, px, pz, low + 0.92, low + 1.04, 1.02, 1.12, 0, true);

  // Concrete runs along the whole west wall and round the south-west corner.
  site.drape(concrete, [[-213.5, 27.5], [-208.05, 27.5], [-208.05, 39.95], [-198.8, 39.95], [-197.9, 40.7], [-194.9, 40.7], [-191.9, 38], [-189.2, 37.55], [-189.1, 38.95], [-192.55, 39.75], [-192.55, 42.3], [-198.1, 42.3], [-199.2, 41.6], [-213, 41.6]], 0.075, 1.5);

  // Handrail beside the walk that falls past the lobby.
  const at = (x: number, z: number) => [x, groundAsl(x, z) + 0.05, z] as const;
  site.rail([at(-190.4, 4.6), at(-187, 5), at(-183.5, 5.3)], rail, { height: 0.95, rails: 1, spacing: 1.7, size: 0.045 });

  // Paved court between the lower floor and Cognitive Science, and the gravel bed above it.
  site.drape(concrete, [[-180.6, 36.2], [-175.4, 35.4], [-174.2, 34], [-173.8, 27.3], [-171.2, 27.3], [-170.8, 37], [-171.6, 39.6], [-174.8, 42.6], [-180.6, 39.2]], 0.08, 1);
  site.drape(site.ground('mulch', 0x8d7a5e), [[-192, 40.3], [-187, 39], [-181.6, 37.8], [-181.3, 39.8], [-178.3, 42.5], [-181.5, 43.2], [-188.5, 43.2], [-192, 42.4]], 0.1, 1);
}
