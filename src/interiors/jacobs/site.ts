import type { InteriorSite } from '../site';

/** The four panes follow the glass of the survey mesh, whose doors are set 48 cm back. */
export const SITE: InteriorSite = {
  id: 'jacobs', title: 'Jacobs Hall', note: 'Engineering lobby',
  doors: ['jacobs_hall_south_lobby', 'jacobs_hall_south_mall', 'jacobs_hall_west_plaza', 'jacobs_hall_roof_lift'],
  views: [
    { id: 'atrium', eye: [201.82, -0.33, -36.9], clear: 0.72, panes: [{ from: [199.035, -34.785], to: [203.672, -34.965], y0: -1.9, y1: 1.47 }] },
    { id: 'atrium-high', eye: [202.2, 7.3, -37.6], clear: 0.62, reach: 110, panes: [{ from: [197.682, -34.264], to: [205.252, -34.558], y0: 1.8, y1: 14.17 }] },
    { id: 'lounge', eye: [229.6, 1.6, -40.6], clear: 0.62, panes: [{ from: [225.062, -39.237], to: [234.352, -39.275], y0: 0.93, y1: 5.87 }] },
    { id: 'mall', eye: [250.9, -0.95, -42.4], clear: 0.72, panes: [{ from: [248.776, -39.866], to: [253.416, -39.91], y0: -2.75, y1: 0.62 }] },
    { id: 'west', eye: [174.3, -1.5, -54.4], clear: 0.72, panes: [{ from: [172.489, -56.726], to: [172.544, -52.086], y0: -3.2, y1: 0.17 }] },
  ],
};
