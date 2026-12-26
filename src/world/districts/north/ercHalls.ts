import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { edgesOf, orientRing } from '../facadeKit';
import { Site } from '../sio/kit';
import { block, box4, entrance, faces, on, sunshade, up, type Ring } from './kit';
import { ercLook, steppedCourt, withPockets, worldRing, type ErcLook } from './ercLook';

/** Africa, Asia, Europe, Latin America and North America halls: one U-shaped plan, five times. */
export const residenceHall = (name: string): FacadeBuilder => (context) => {
  const s = Site.facade(context), look = ercLook(s), survey = worldRing(context);
  const xe = Math.max(...survey.map((p) => p[0])), zn = Math.min(...survey.map((p) => p[1])) + 1;
  const at = (points: Ring): PlanPoint[] => points.map(([x, z]) => [xe + x, zn + z]);
  const floors = [4.25, 6.95, 9.65, 12.4], roof = 15.1;
  const body = at([[0, 0], [0, 5.9], [-1.5, 5.9], [-1.5, 20.8], [0, 20.8], [0, 26.3], [-24.8, 26.3], [-24.8, 20.6], [-24.1, 20.6], [-24.1, 19.3], [-20.4, 19.3], [-20.4, 7.5], [-24.1, 7.5], [-24.1, 5.9], [-24.8, 5.9], [-24.8, 0]]);
  const { ring, mouths } = withPockets(body, at([[-20.4, 13.4]]), 8.1);
  block(s, look, ring, floors, roof, (e, i) => {
    const f = faces(e);
    if (f === 'e') return e.length > 10 ? (i ? 'nWWn' : 'n...n') : e.length > 4 ? 'w' : '';
    if (f === 'w') return e.length > 10 ? 'nbn' : e.length > 4 ? 'w' : '';
    return '';
  });
  for (const e of mouths) steppedCourt(s, look, e, [4.25, 6.85, 9.6, 12.35], 2.7, 8.1);
  // Angled bay windows down both flanks.
  for (const [side, z] of [[-1, 0], [1, 26.3]] as const) for (let k = 0; k < 5; k++) {
    const x = -5.4 - k * 3.55, wedge = (grow: number) => orientRing(at([[x + grow, z], [x - 1.5 - grow, z], [x - 1, z + side * (0.95 + grow)]]));
    s.prism(look.wall, wedge(0), up(3.6), up(roof));
    floors.forEach((y, i) => {
      s.prism(look.glass, wedge(0.03), up(y + 0.45), up((floors[i + 1] ?? roof) - 0.5));
      s.prism(look.frame, wedge(0.06), up(y + 0.36), up(y + 0.45)); s.prism(look.frame, wedge(0.06), up(y + 1.75), up(y + 1.81));
    });
  }
  s.box(look.wall, xe - 11, zn + 13.2, up(roof - 0.4), up(roof + 2), 2.6, 3.4);
  s.box(look.metal, xe - 6, zn + 4, up(roof), up(roof + 0.35), 1.2, 1.2); s.box(look.metal, xe - 6, zn + 21, up(roof), up(roof + 0.35), 1.2, 1.2);
  entrance(s, look, body, xe - 1.5, zn + 13.4, name);
  return s.finish();
};

/** Earth Hall north and south: the bowed apartment row, terraced to the green, with top-floor boxes over the bamboo court. */
export const earthHall = (name: string, pockets: Ring, door: PlanPoint): FacadeBuilder => (context) => {
  const s = Site.facade(context), look = ercLook(s), survey = worldRing(context), floors = [4.7, 7.5, 10.3, 13.05], roof = 15.8;
  const { ring, mouths } = withPockets(survey, pockets, 7);
  block(s, look, ring, floors, roof, (e, i) => {
    const f = faces(e);
    if (f === 'e') return e.length < 6 ? 'n' : i === 3 ? 'nn' : i === 1 ? 'nbnb' : 'nWnb';
    if (f === 'w') return e.length < 4.5 ? '' : 'Wn';
    return e.length > 6 ? (i ? 'n.n' : 'n') : '';
  });
  for (const e of mouths) steppedCourt(s, look, e, [4.7, 7.5, 10.3, 13.05], 2.3, 7);
  // Cantilevered bedrooms on the court side.
  for (const e of edgesOf(orientRing(ring))) {
    if (faces(e) !== 'e' || e.length < 9) continue;
    const u0 = e.length * 0.3, u1 = u0 + 5.4;
    block(s, look, [on(e, u0, -0.2), on(e, u1, -0.2), on(e, u1, 1.7), on(e, u0, 1.7)], [13.05], roof + 0.02, (o) => o.length > 5 && faces(o) === 'e' ? 'n.n' : '', { foot: 12.7, depth: 0.3, solid: false });
    const [cx, cz] = on(e, (u0 + u1) / 2, 0.8);
    s.box(look.timber, cx, cz, up(12.62), up(12.7), 5.2, 1.7, e.yaw);
  }
  entrance(s, look, survey, ...door, name);
  return s.finish();
};

/** Middle East and Oceania halls: plain bars with sunshades to the court and balconies at the ends. */
export const barHall = (name: string, door: PlanPoint): FacadeBuilder => (context) => {
  const s = Site.facade(context), look = ercLook(s), ring = worldRing(context), roof = 18.5;
  block(s, look, ring, [7.5, 10.2, 12.95, 15.7], roof, (e, i) => {
    const f = faces(e);
    if (f === 'w') return 'SnSb';
    if (f === 'e') return i ? 'WnwnWb' : 'wnwnwl';
    return i ? 'w' : '';
  });
  const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), x = (Math.min(...xs) + Math.max(...xs)) / 2;
  for (const t of [0.2, 0.42, 0.64, 0.86]) s.box(look.metal, x, Math.min(...zs) + (Math.max(...zs) - Math.min(...zs)) * t, up(roof), up(roof + 0.4), 1.1, 1.1);
  entrance(s, look, ring, ...door, name);
  return s.finish();
};

interface CourtHall {
  name: string;
  /** Lower bar along Scholars Drive, taller bar on the uphill side. */
  street: Ring; uphill: Ring;
  /** Storey cut down to the lower roof, and the corner pieces of the top storey. */
  low?: { ring: Ring; roof: number }[];
  bridges: Ring[];
  door: PlanPoint;
  extra?: (s: Site, look: ErcLook) => void;
}

/** Geneva, Kathmandu, Cuzco and Asante: two bars either side of the promenade, joined by top-floor bridges. */
export const courtHall = (hall: CourtHall): FacadeBuilder => (context) => {
  const s = Site.facade(context), look = ercLook(s), court = [12.1, 14.85, 17.6];
  block(s, look, hall.street, [9.4, ...court], 20.4, (e, i) => {
    const f = faces(e);
    if (f === 'w') return i === 3 ? 'SnSn' : i ? 'WnWb' : 'wnw';
    if (f === 'e') return i === 1 ? 'GnGb' : i ? 'nWnb' : '';
    return i ? 'n' : '';
  });
  block(s, look, hall.uphill, [...court, 20.4], 23.2, (e, i) => {
    const f = faces(e);
    if (f === 'w') return i === 0 ? 'GDnG' : i === 3 ? 'SnSn' : 'SnWb';
    if (f === 'e') return i ? 'WnwnW' : '';
    return i ? 'n' : '';
  });
  for (const { ring, roof } of hall.low ?? []) block(s, look, ring, [...court, 20.4].filter((y) => y < roof - 2), roof, (e, i) => faces(e) === 'e' || faces(e) === 'w' ? (i ? 'w' : '') : i ? 'n' : '');
  for (const ring of hall.bridges) {
    block(s, look, ring, [20.4], 23.2, () => '', { foot: 20, solid: true });
    for (const e of edgesOf(orientRing(ring))) {
      if (e.length < 12) continue;
      // Five slots under one long slatted canopy, as photographed on both faces.
      for (let k = 0; k < 5; k++) {
        const u = e.length * 0.5 + (k - 2) * 2.7, w = k === 2 ? 0.65 : 0.36;
        s.onEdge(look.bands!.material, e, u - w, u + w, up(20.5), up(22.45), 0.02, 0.03);
        s.onEdge(look.frame, e, u - w + 0.05, u + w - 0.05, up(21.35), up(22.4), 0.04, 0.03);
        s.onEdge(look.glass, e, u - w + 0.11, u + w - 0.11, up(21.4), up(22.35), 0.06, 0.03);
      }
      sunshade(s, look.metal, e, e.length * 0.5 - 7, e.length * 0.5 + 7, up(22.62), 1.7, 8);
    }
  }
  hall.extra?.(s, look);
  entrance(s, look, hall.uphill, ...hall.door, hall.name, 12.1);
  return s.finish();
};

export const genevaHall = courtHall({
  name: 'Geneva Hall', door: [-404.3, -490],
  street: [[-433.7, -508.3], [-419, -508.4], [-419, -476.6], [-433.6, -476.5]],
  uphill: [[-404.4, -508.5], [-392.1, -508.7], [-392, -487.9], [-393, -487.9], [-392.8, -476.9], [-404.4, -476.8]],
  bridges: [box4(-428, -508.5, -404.4, -502), box4(-428, -482, -404.4, -476.7)],
});
export const kathmanduHall = courtHall({
  name: 'Kathmandu Hall', door: [-404.3, -422],
  street: [[-432.4, -406.9], [-432.4, -440.9], [-420.4, -441], [-418.8, -407.1]],
  uphill: [[-404.9, -441.2], [-392.1, -441.4], [-391.8, -424.3], [-390.6, -424.3], [-390.6, -413], [-403.2, -413]],
  low: [{ ring: [[-403.2, -413], [-390.6, -413], [-390.5, -407.6], [-402.9, -407.2]], roof: 20.4 }],
  bridges: [box4(-427, -441, -404.9, -435.9)],
});
export const cuzcoHall = courtHall({
  name: 'Cuzco Hall', door: [-400.2, -385],
  street: [[-429.5, -369.3], [-429.6, -385.3], [-430.9, -385.3], [-431.1, -403.1], [-418.6, -403.2], [-415.7, -369.3]],
  uphill: [[-402.6, -403.4], [-394.4, -403.6], [-394.4, -397], [-387.8, -396.6], [-387.8, -385.8], [-386.5, -385.8], [-386.2, -375.9], [-398.9, -375.9]],
  low: [{ ring: [[-398.9, -375.9], [-386.2, -375.9], [-385.2, -369.5], [-398.1, -369.2]], roof: 20.4 }, { ring: [[-394.4, -403.6], [-389.3, -403.6], [-389.2, -397], [-394.4, -397]], roof: 20.4 }],
  bridges: [box4(-426, -403.2, -402.6, -397.5)],
});
export const asanteHall = courtHall({
  name: 'Asante Hall', door: [-394, -345],
  street: [[-428.3, -365.3], [-415.7, -365.4], [-413.4, -347.4], [-427.9, -347.4]],
  uphill: [[-397.8, -365.5], [-391, -365.5], [-391, -359], [-382.6, -358.9], [-382.3, -348.4], [-381.1, -348.4], [-381, -330], [-391, -329.5]],
  low: [{ ring: [[-391, -365.6], [-384.1, -365.6], [-383.9, -359], [-391, -359]], roof: 20.4 }, { ring: [[-426.8, -347.4], [-413.4, -347.4], [-412.2, -337.6], [-426.7, -337.6]], roof: 17.7 }],
  bridges: [box4(-421, -365.4, -397.8, -359.5)],
  // Classroom wing: one tall storey under a roof deck that joins the Great Hall terrace.
  extra: (s, look) => {
    const wing: Ring = [[-426.7, -337.6], [-412.2, -337.6], [-410, -321.7], [-415.1, -319.6], [-410.9, -314.1], [-417, -310.3], [-422.2, -315.9], [-426.4, -312.7]];
    block(s, { ...look, parapet: 0.15 }, wing, [12.1], 16, (e) => faces(e) === 'e' ? 'GDGG' : faces(e) === 'w' ? 'WnW' : e.length > 6 ? 'n' : '', { bands: true });
    s.deck(orientRing(wing), up(15.4), up(16));
    for (const [a, b] of [[[-426.6, -337], [-426.4, -313.2]], [[-410.2, -321.9], [-412.1, -336.5]]] as [PlanPoint, PlanPoint][]) s.rail([[a[0], up(16.1), a[1]], [b[0], up(16.1), b[1]]], look.metal, { height: 1, infill: 'pickets' });
  },
});

/** Mesa Verde Hall: a cloister of apartments with gateways to Ridge Walk and the plaza. */
export const mesaVerde: FacadeBuilder = (context) => {
  const s = Site.facade(context), look = ercLook(s), floors = [12.1, 14.85, 17.65, 20.4], roof = 23.2;
  const z0 = -554.6, z1 = -542, z2 = -527.5, z3 = -514;
  const wing = (ring: Ring) => block(s, look, ring, floors, roof, (e, i) => {
    const f = faces(e);
    if (f === 's' || f === 'n') return Math.abs(e.a[1] - z1) < 0.5 || Math.abs(e.a[1] - z2) < 0.5 ? (i === 0 ? 'GnDn' : i === 3 ? 'SnSb' : 'WnWb') : 'WnwnWb';
    return i === 1 || i === 3 ? 'n' : '';
  });
  wing([[-384, -553.2], [-372.8, -553.2], [-372.8, z0], [-331.1, z0], [-331.1, z1], [-383.9, z1]]);
  wing([[-383.8, z2], [-331, z2], [-330.8, z3], [-372.6, z3 + 0.2], [-372.6, -515.2], [-383.7, -515.1]]);
  for (const [ring, floor, top, foot] of [[box4(-384, z1, -377.4, z2), 20.4, 23.2, 20], [box4(-338, -549, -330.9, -521.5), 23.2, 25.9, 22.5]] as const) {
    block(s, look, ring, [floor], top, () => '', { foot });
    for (const e of edgesOf(orientRing(ring))) {
      if (faces(e) === 'n' || faces(e) === 's') continue;
      for (let k = 0; k < 5; k++) {
        const u = e.length / 2 + (k - 2) * 2.6, w = k === 2 ? 1.5 : 0.36;
        s.onEdge(look.frame, e, u - w, u + w, up(floor + 0.45), up(top - 0.62), 0, 0.03);
        s.onEdge(look.glass, e, u - w + 0.06, u + w - 0.06, up(floor + 0.51), up(top - 0.68), 0.03, 0.02);
      }
      sunshade(s, look.metal, e, e.length / 2 - 6.6, e.length / 2 + 6.6, up(top - 0.42), 1.5, 7);
    }
  }
  entrance(s, look, box4(-383.9, z2, -331, z3), -357, z2, 'Mesa Verde Hall');
  return s.finish();
};
