import type { FacadeBuilder } from '../../facadeKit';
import { Site, type Vec3 } from '../../sio/kit';
import { tables } from './canyonVista';
import { pergola } from './halls';
import { asl, Massing, type Block, type Rect, type Side } from './massing';

/*
 * Warren Student Activity Center. Roof steps, patio wall, shade sail and trellises follow the 2024 lidar and aerial.
 * No photograph of its walls was found: windows, doors and the stucco colour are estimated from the apartments.
 */
const FLOOR = -7.25;

const center: FacadeBuilder = (context) => {
  const site = Site.facade(context);
  const stucco = site.tone(0xe9dac2), trim = site.tone(0xd3bfa3), roof = site.tone(0xbdbab0), coping = site.m.plain(0xe6e1d5, 0.7), frame = site.m.plain(0x2f3030, 0.5, 0.3), joint = site.m.plain(0xb9a78d, 0.95);
  const vent = site.m.plain(0xb9b8b2, 0.6, 0.3), white = site.m.plain(0xf1efe8, 0.6), teal = site.m.plain(0x5f9d9c, 0.8), red = site.m.plain(0x8c2820, 0.55), wood = site.m.plain(0x8a6243, 0.8);
  const block = (top: number, ...rects: Rect[]): Block[] => rects.map((at) => ({ at, top }));
  const plan = new Massing(site, context.origin, 44.52, [
    ...block(-4.35, [-26.8, -10.4, -13, -1.2], [-10.4, -8.4, -13, -9.9], [-14, 9, -9.9, -1.2], [-3, 0.5, -11.2, -9.9], [9, 12.2, -7.4, 6.8], [-14, -3, -1.2, 9.3], [-3, 8.2, -1.2, 6.6], [12.2, 19, -2, 12.6], [8.2, 20.5, 6.8, 13]),
    ...block(-2.95, [-22, -10.4, -13, -4.1], [-10.4, 6.2, -6.8, 0.7], [-11, -2.8, -1.2, 6.4], [11, 14.3, 3.7, 13], [14.3, 17.7, 3.7, 7.2]), ...block(-2.2, [-10.8, -6.8, -1.7, 1.2]),
  ], [], -8.9, 0.28);

  const glaze = (side: Side, u: number, v: number, width: number, cols: number) => {
    const a = side.endsWith('u') ? v : u, wall = plan.find(side, u, v, FLOOR + 1);
    if (!wall?.open({ a: [a - width / 2, a + width / 2], y: [Math.max(FLOOR, plan.ground(...wall.grid(a, 0.5))) + 0.03, FLOOR + 2.4], cols, frame: red, bar: 0.86, door: true, deep: 0.2 })) return;
    wall.box(trim, [a - width / 2 - 0.4, a + width / 2 + 0.4], [FLOOR + 2.5, FLOOR + 2.68], [0, 1.1]);
  };
  // Doors to the walk, to the round patio, under the shade sail and to the walled court.
  for (const [side, u, v, w, n] of [['-v', 5, -9.9, 3.2, 3], ['-v', -16, -13, 4.4, 4], ['+v', -19, -1.2, 4, 4], ['+v', 2.6, 6.6, 5, 5], ['+u', 19, 1.6, 2.2, 2], ['+u', 20.5, 9.8, 2.2, 2]] as const) glaze(side, u, v, w, n);
  for (const { wall, a } of plan.runs([FLOOR + 0.8, FLOOR + 2.4])) {
    const count = Math.floor((a[1] - a[0]) / 3.6);
    for (let i = 0; i < count; i++) { const at = a[0] + (a[1] - a[0]) * (i + 0.5) / count; wall.open({ a: [at - 0.85, at + 0.85], y: [FLOOR + 0.9, FLOOR + 2.35], cols: 2, frame, deep: 0.16 }); }
  }
  // High windows where one roof stands over the next.
  for (const { wall, a } of plan.runs([-3.95, -3.15])) {
    const count = Math.floor((a[1] - a[0]) / 3);
    for (let i = 0; i < count; i++) { const at = a[0] + (a[1] - a[0]) * (i + 0.5) / count; wall.open({ a: [at - 0.7, at + 0.7], y: [-3.95, -3.2], cols: 2, frame, deep: 0.12 }); }
  }

  const wall = (r: Rect, height: number) => {
    const g = Math.min(plan.ground(r[0], r[2]), plan.ground(r[1], r[3]));
    plan.box(stucco, r, [g - 0.6, g + height], true);
    plan.box(coping, [r[0] - 0.04, r[1] + 0.04, r[2] - 0.04, r[3] + 0.04], [g + height, g + height + 0.07]);
  };
  // Court wall on the south-west, with the gate at its corner, and the front patio.
  wall([-2.8, -2.55, 6.6, 13], 1.9);
  wall([-2.8, 5.4, 12.8, 13], 1.9);
  wall([19, 25, 9.8, 10], 1.2);
  wall([24.8, 25, 1, 10], 1.2);
  wall([19, 22.4, -3.6, -3.4], 1.2);
  pergola(plan, [-2.2, 3.4, 9.6, 12.4], FLOOR + 2.6, { post: white, beam: wood }, FLOOR - 0.3, 0.22, 0);

  // Teal sail on four posts.
  const [cu, cv] = [-18, 2.3], at = (u: number, v: number, y: number): Vec3 => { const [x, z] = plan.at(u, v); return [x, asl(y), z]; };
  const corners = [[-21.3, -0.2], [-14.7, -0.2], [-14.7, 4.8], [-21.3, 4.8]] as const;
  site.faces(teal, corners.map(([u, v], i) => { const [u1, v1] = corners[(i + 1) % 4]; return [at(u, v, -4.05), at(u1, v1, -4.05), at(cu, cv, -3.45)]; }));
  for (const [u, v] of corners) { const [x, z] = plan.at(u + Math.sign(cu - u) * 0.1, v + Math.sign(cv - v) * 0.1); site.column(vent, x, z, asl(plan.ground(u, v) - 0.4), asl(-4.02), 0.12, true); }
  // White trellis over the picnic tables west of the building.
  pergola(plan, [-34.6, -28.6, -3.4, 1.8], plan.ground(-31, -0.8) + 2.75, { post: white, beam: white }, plan.ground(-31, -0.8) - 0.4, 0.24, 0);
  tables(plan, { vent, white }, [[-33, -2], [-30.3, -2], [-33, 0.6], [-30.3, 0.6], [-19.8, 1.4], [-16.4, 2.8], [21.6, 6.6], [22.6, 2]]);

  plan.build({ wall: stucco, roof, coping, glass: site.glazing(), joint, plinth: { material: trim, top: FLOOR + 0.35 } }, [FLOOR + 2.72]);
  for (const [u, v] of [[-15, -8], [-4, -3], [2, -3], [-6, 4], [14, 9], [15.6, 0]]) { const y = plan.top(u, v); plan.box(vent, [u - 0.55, u + 0.55, v - 0.45, v + 0.45], [y, y + 0.65]); }
  const face = plan.find('-v', 5, -9.9, FLOOR + 2);
  if (face) { const [x, y, z] = face.point(5, FLOOR + 2.98, 1.18); plan.box(trim, [2.2, 7.8, -11.05, -10.95], [FLOOR + 2.68, FLOOR + 3.28]); site.text('WARREN STUDENT ACTIVITY CENTER', x, y, z, face.yaw, 0.3, '#7c241d', '700 100px Helvetica, Arial, sans-serif'); }
  plan.flush();
  return site.finish();
};

export const activityCenter: Record<string, FacadeBuilder> = { osm_warren_student_activity_center_31808533: center };
