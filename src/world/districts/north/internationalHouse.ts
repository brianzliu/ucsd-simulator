import { orientRing, type DistrictMaterials, type FacadeBuilder, type PlanPoint } from '../facadeKit';
import { groundAsl, offsetRing, Site, type Vec3 } from '../sio/kit';
import { block, box4, edgeNear, entrance, faces, on, pane, planter, shrub, up, type Ring, type WallLook } from './kit';

const TILE = 0xa85638;

function creamLook(s: Site): WallLook {
  const { m } = s;
  return {
    wall: s.tone(0xe0d0b0), frame: m.plain(0x5a4a3c, 0.6), glass: pane(s, 0x4f626a), dark: m.plain(0x2f2a26, 0.7), metal: m.plain(0x4a4440, 0.5, 0.3), roof: s.tone(0xaeaba2), parapet: 0,
    cells: {
      w: { width: 1.5, gap: 2, sill: 0.85, head: 0.4, cols: 2, rows: 2 }, t: { width: 1.3, gap: 1.7, sill: 0.15, head: 0.4, cols: 2, rows: 3 },
      D: { width: 2.2, gap: 2, sill: 0.02, head: 0.35, cols: 2, rows: 2, kind: 'door' }, W: { width: 2.6, gap: 1.8, sill: 0.8, head: 0.5, cols: 3, rows: 2 },
    },
  };
}

/** Hipped tile roof running round a sunken flat roof, as the lidar shows on all three buildings. */
function tiledRing(s: Site, look: WallLook, ring: Ring, eave: number, ridge: number, well: number, inset: number) {
  const o = orientRing(ring), tile = s.pattern('tile', TILE), rim = offsetRing(o, 0.85), top = offsetRing(o, -inset), inner = offsetRing(o, -inset - 0.5);
  const p = (r: Ring, i: number, y: number): Vec3 => { const [x, z] = r[i % r.length]; return [x, up(y), z]; };
  const slopes: Vec3[][] = [], backs: Vec3[][] = [], caps: Vec3[][] = [];
  for (let i = 0; i < o.length; i++) {
    slopes.push([p(rim, i, eave), p(rim, i + 1, eave), p(top, i + 1, ridge), p(top, i, ridge)]);
    caps.push([p(top, i, ridge), p(top, i + 1, ridge), p(inner, i + 1, ridge - 0.05), p(inner, i, ridge - 0.05)]);
    backs.push([p(inner, i, ridge), p(inner, i + 1, ridge), p(inner, i + 1, well), p(inner, i, well)]);
    s.beam(tile, p(rim, i, eave + 0.08), p(top, i, ridge + 0.05), 0.28, 0.16);
  }
  s.faces(tile, slopes); s.faces(tile, caps); s.faces(look.wall, backs);
  s.prism(look.roof, inner, up(well - 0.3), up(well));
  // Boarded eaves and gutter.
  s.band(s.m.plain(0x6b4c34, 0.8), o, up(eave - 0.22), up(eave), 0, 0.84); s.band(look.metal, rim, up(eave - 0.12), up(eave + 0.03), -0.06, 0.1);
}

/** Arcade of round-headed openings on square piers. */
function arcade(s: Site, look: WallLook, a: PlanPoint, b: PlanPoint, out: PlanPoint, foot: number, top: number, bays: number) {
  const dx = (b[0] - a[0]) / bays, dz = (b[1] - a[1]) / bays, w = Math.hypot(dx, dz), yaw = Math.atan2(-dz, dx);
  for (let i = 0; i <= bays; i++) s.box(look.wall, a[0] + dx * i, a[1] + dz * i, up(foot - 0.6), up(top), 0.7, 0.5, yaw, true);
  const spring = top - 1.55, r = w / 2 - 0.35;
  for (let i = 0; i < bays; i++) {
    const pt = (u: number, y: number): Vec3 => [a[0] + dx * (i + u / w), up(y), a[1] + dz * (i + u / w)], N = 10;
    for (const off of [-0.2, 0.2]) {
      const loops: Vec3[][] = [], move = ([x, y, z]: Vec3): Vec3 => [x + out[0] * off, y, z + out[1] * off];
      for (let k = 0; k < N; k++) { const c = (j: number) => { const t = Math.PI * j / N; return [w / 2 - Math.cos(t) * r, spring + Math.sin(t) * Math.min(r, 1.25)] as const; }; const [u0, y0] = c(k), [u1, y1] = c(k + 1); loops.push([move(pt(u0, y0)), move(pt(u1, y1)), move(pt(u1, top)), move(pt(u0, top))]); }
      s.faces(look.wall, loops);
    }
    s.box(look.wall, a[0] + dx * (i + 0.5), a[1] + dz * (i + 0.5), up(top - 0.1), up(top + 0.3), w, 0.5, yaw);
  }
}

const twoStorey = (name: string, ring: Ring, door: PlanPoint, side: 'n' | 's'): FacadeBuilder => (context) => {
  const s = Site.facade(context), look = creamLook(s);
  block(s, look, ring, [17, 19.6], 22.1, (e, i) => i ? 'w' : faces(e) === side ? 'tDt' : 't', { depth: 0.45, roof: false });
  tiledRing(s, look, ring, 22, 24, 22.3, 7);
  // Walk under tiles facing the fountain court.
  const e = edgeNear(ring, ...door), a = on(e, 3.4, 2.6), b = on(e, e.length - 3.4, 2.6), tile = s.pattern('tile', TILE);
  arcade(s, look, a, b, e.normal as PlanPoint, 17, 20, 7);
  const low = (p: PlanPoint, y: number): Vec3 => [p[0], up(y), p[1]];
  s.slab(tile, [low(on(e, 2.6, 3.3), 20.15), low(on(e, e.length - 2.6, 3.3), 20.15), low(on(e, e.length - 2.6, 0), 21.2), low(on(e, 2.6, 0), 21.2)], 0.2, look.wall);
  entrance(s, look, ring, ...door);
  const [tx, tz] = on(e, e.length / 2, 0.06);
  s.text(name, tx, up(19.5), tz, e.yaw, 0.36, '#4d3b2c', '600 90px Georgia, serif');
  return s.finish();
};
export const gildred = twoStorey('Gildred Latin American Studies Building', [[-329.7, -502.9], [-329.5, -476.8], [-364.8, -476.5], [-364.9, -502.8]], [-347, -476.6], 's');
export const copley = twoStorey('Copley International Conference Center', [[-363.7, -415.4], [-364.5, -441.4], [-329.3, -442], [-328.7, -416.1]], [-347, -441.7], 'n');

export const instituteOfTheAmericas: FacadeBuilder = (context) => {
  const s = Site.facade(context), look = creamLook(s);
  const ring: Ring = [[-327.1, -441.5], [-327.2, -476.8], [-301.9, -476.8], [-301.9, -445.5], [-298.3, -445.5], [-298.3, -420.6], [-324.1, -420.6], [-324.1, -441.5]];
  block(s, look, ring, [17, 20.3, 23.6], 26.9, (e, i) => e.length < 5 ? '' : i === 0 ? (faces(e) === 'w' ? 'tDt' : 't') : i === 1 && faces(e) === 'w' ? 'W' : 'w', { depth: 0.45, roof: false });
  // The two halves carry their own tile rings.
  tiledRing(s, look, box4(-327.15, -476.8, -301.9, -443.4), 26.8, 28.4, 26.7, 6.4);
  tiledRing(s, look, box4(-324.1, -444, -298.3, -420.6), 26.5, 28.2, 27.3, 6.4);
  entrance(s, look, ring, -327.1, -459);
  const a: PlanPoint = [-329.9, -473], b: PlanPoint = [-329.9, -445], tile = s.pattern('tile', TILE);
  arcade(s, look, a, b, [-1, 0], 17, 20, 7);
  s.slab(tile, [[-330.6, up(20.15), -473.8], [-330.6, up(20.15), -444.2], [-327.1, up(21.2), -444.2], [-327.1, up(21.2), -473.8]], 0.2, look.wall);
  s.text('Institute of the Americas', -327.24, up(22.1), -459, -Math.PI / 2, 0.55, '#4d3b2c', '600 90px Georgia, serif');
  return s.finish();
};

/** Fountain court between the three buildings: pale paving ruled with brick, trees in the corners. */
export function fountainCourt(m: DistrictMaterials) {
  const s = Site.ground('international_house_grounds', m), pale = s.pattern('paving', 0xcdbba2), brick = m.plain(0xa4604a, 0.9), stone = s.tone(0xd8cbb0), leaf = m.plain(0x5b7440, 1), mulch = s.ground('mulch', 0x6d543d);
  s.drape(pale, box4(-359, -473.8, -329.4, -444.6), 0.055, 1.5);
  for (let x = -357; x <= -331; x += 5.2) s.path(brick, [[x, -473.4], [x, -459], [x, -445]], 0.45, 0.085);
  for (let z = -471; z <= -446; z += 5) s.path(brick, [[-358.6, z], [-344, z], [-329.8, z]], 0.45, 0.085);
  const g = groundAsl(-347.6, -459.6), ring = (r: number): PlanPoint[] => orientRing(Array.from({ length: 16 }, (_, i) => [-347.6 + Math.cos(i * Math.PI / 8) * r, -459.6 + Math.sin(i * Math.PI / 8) * r]));
  s.band(stone, ring(2), g - 0.3, g + 0.55, -0.35, 0.35); s.collideRing(ring(2), g - 0.3, g + 0.55);
  const water = m.plain(0x3f7f9c, 0.12, 0.2);
  s.prism(water, ring(1.7), g - 0.1, g + 0.38); s.column(stone, -347.6, -459.6, g, g + 1.5, 0.35, true); s.column(stone, -347.6, -459.6, g + 1.35, g + 1.5, 1.5); s.column(water, -347.6, -459.6, g + 1.5, g + 1.53, 1.3); s.column(stone, -347.6, -459.6, g + 1.5, g + 1.95, 0.22);
  for (const [x, z] of [[-343, -466], [-353.4, -453.4], [-337, -452], [-353.4, -466.4]] as const) {
    const bed = box4(x - 1.8, z - 1.8, x + 1.8, z + 1.8); planter(s, stone, mulch, bed, 0.42);
    for (let i = 0; i < 6; i++) shrub(s, leaf, x + Math.cos(i * 1.05) * 1, groundAsl(x, z) + 0.3, z + Math.sin(i * 1.05) * 1, 0.55, 0.65, i * 7 + Math.round(x));
  }
  const { colliders = [] } = s.finish();
  return { group: s.batch.finish(), colliders };
}
