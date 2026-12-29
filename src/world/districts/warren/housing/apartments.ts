import type { FacadeBuilder } from '../../facadeKit';
import { Site, type Vec3 } from '../../sio/kit';
import { BLACK, BRENNAN, COURT_HALL, DOUGLAS, GOLDBERG, STOREY, type ApartmentPlan } from './apartmentData';
import { asl, Massing, type Deck, type Run, type Span, type Side, type Wall } from './massing';
import { switchback } from './switchback';

/*
 * Warren's apartments: painted block in 2.6 m storeys that step down with the hill, open concrete galleries on the
 * courtyard side, balconies with solid ends on the other. Colours and window sizes come from photographs of the
 * street side (Wikimedia Commons) and of the Douglas courtyard (Swinerton). Which wall has which window is estimated.
 */
const OPPOSITE: Record<Side, Side> = { '+u': '-u', '-u': '+u', '+v': '-v', '-v': '+v' };
const NORMALS: Record<Side, readonly [number, number]> = { '+u': [1, 0], '-u': [-1, 0], '+v': [0, 1], '-v': [0, -1] };

const apartment = (data: ApartmentPlan): FacadeBuilder => (context) => {
  const site = Site.facade(context), level = (k: number) => data.floor + STOREY * k;
  const paint = site.tone(0xe8cfae), concrete = site.tone(0xcfc3b1), roof = site.tone(0xcac5ba), coping = site.tone(0xd9cdba);
  const joint = site.m.plain(0xb09a80, 0.95), pipe = site.m.plain(0x8a4a38, 0.55, 0.1), door = site.m.plain(0x5c2a24, 0.6);
  const dark = site.m.plain(0x2e2926, 0.5, 0.2), glass = site.glazing(), vent = site.m.plain(0xb9b8b2, 0.6, 0.3);
  const lamp = site.m.glass(0xe9dcc0, 0xffd9a0);

  const probe = new Massing(site, context.origin, data.angle, data.blocks.map(([a, b, c, d, n]) => ({ at: [a, b, c, d], top: level(n) })), [], -99);
  const buried = (r: readonly number[], y: number) => probe.ground((r[0] + r[1]) / 2, (r[2] + r[3]) / 2) > y + 0.35;
  const stack = (kind: Deck['kind'], from: number) => ([u0, u1, v0, v1, n]: readonly number[]): Deck => ({
    at: [u0, u1, v0, v1], kind,
    floors: Array.from({ length: Math.max(1, n - from + 1) }, (_, i) => level(n - i)).filter((y) => !buried([u0, u1, v0, v1], y)),
  });
  const decks: Deck[] = [
    // On the low side of the hill the ground floor stands clear of the ground and has a walkway too.
    ...data.galleries.map((row) => stack('gallery', probe.ground((row[0] + row[1]) / 2, (row[2] + row[3]) / 2) < level(0) - 1.3 ? 0 : Math.min(1, row[4]))(row)), ...data.balconies.map(stack('balcony', 1)),
    ...(data.bridge ? [stack('bridge', 2)(data.bridge)] : []),
  ].filter(({ floors }) => floors.length);
  const lowest = Math.min(...data.blocks.flatMap(([a, b, c, d]) => [[a, c], [b, c], [a, d], [b, d]].map(([u, v]) => probe.ground(u, v)))) - 0.7;
  const plan = new Massing(site, context.origin, data.angle, data.blocks.map(([a, b, c, d, n]) => ({ at: [a, b, c, d], top: level(n) })), decks, lowest);

  const ground = (wall: Wall, a: number) => plan.ground(...wall.grid(a, 0.5));
  /** Doors only where someone can stand in front of them. */
  const doorstep = (wall: Wall, a: number, y: number) => {
    if (plan.floorAt(...wall.grid(a, 0.4), y)) return y;
    const g = ground(wall, a);
    return g > y - 0.5 && g < y + 0.45 ? g : undefined;
  };

  const galleryFront = (wall: Wall, [from, to]: Span, y: number) => {
    const count = Math.max(1, Math.round((to - from) / 4.4)), bay = (to - from) / count;
    for (let i = 0; i < count; i++) {
      const at = from + bay * i, foot = doorstep(wall, at + 0.9, y);
      if (bay < 1.5) continue;
      if (foot !== undefined && wall.open({ a: [at + 0.4, at + 1.35], y: [foot + 0.02, foot + 2.1], fill: door, frame: dark, door: true, deep: 0.1 })) {
        wall.box(lamp, [at + 1.6, at + 1.74], [foot + 1.85, foot + 2.05], [0, 0.1]);
      }
      if (bay > 3.4) wall.open({ a: [at + bay - 1.75, at + bay - 0.45], y: [y + 0.95, y + 2.1], cols: 2, frame: dark });
    }
  };
  const openFront = (run: Run, [from, to]: Span, y: number, k: number) => {
    const { wall } = run, length = to - from;
    if (length < 1.25) return;
    const count = Math.max(1, Math.round(length / 3.3)), bay = length / count, seed = Math.abs(Math.round(wall.at * 3 + from)) % 2;
    for (let i = 0; i < count; i++) {
      const at = from + bay * (i + 0.5), tall = length > 1.9 && (i + seed) % 3 !== 1;
      const [w, sill, head] = tall ? [1.05, y + 0.62, y + 2.08] : [0.6, y + 1.35, y + 1.98];
      if (!wall.open({ a: [at - w / 2, at + w / 2], y: [sill, head], cols: tall ? 2 : 1, frame: dark, deep: 0.14 })) continue;
      if (tall) wall.box(coping, [at - w / 2 - 0.05, at + w / 2 + 0.05], [sill - 0.09, sill], [-0.05, 0.05]);
      // Heads line up with the joint of the storey above; one vent pipe a bay at the roof.
      if (k === 0 && i === 0 && length > 6) wall.box(vent, [from + 0.35, from + 0.45], [ground(wall, from + 0.4), y + 2.5], [0, 0.1]);
    }
  };
  if (data.entry) {
    const [side, u, v] = data.entry, a = side.endsWith('u') ? v : u, foot = plan.ground(...(side.endsWith('u') ? [u + NORMALS[side][0] * 0.6, v] : [u, v + NORMALS[side][1] * 0.6]) as [number, number]);
    const wall = plan.find(side, u, v, foot + 1);
    if (wall?.open({ a: [a - 0.95, a + 0.95], y: [foot + 0.02, foot + 2.2], cols: 2, frame: dark, bar: 0.86, door: true, deep: 0.25 })) {
      wall.box(concrete, [a - 1.5, a + 1.5], [foot + 2.32, foot + 2.52], [0, 1.2]);
      wall.box(lamp, [a + 1.15, a + 1.3], [foot + 1.75, foot + 1.98], [0, 0.1]);
      const [x, y, z] = wall.point(a, foot + 2.86, 0.03);
      site.text(data.name.toUpperCase(), x, y, z, wall.yaw, 0.5, '#6f3a2e', '700 100px Helvetica, Arial, sans-serif');
    }
  }
  for (let k = -1; k < 6; k++) for (const run of plan.runs([level(k) + 0.3, level(k) + 2.2])) for (const { a, front } of plan.fronts(run, level(k))) {
    const y = level(k), middle = (a[0] + a[1]) / 2, half = Math.min(1.25, (a[1] - a[0]) / 2 - 0.25);
    if (front === 'balcony' && half > 0.5) {
      const foot = doorstep(run.wall, middle, y);
      if (foot !== undefined) run.wall.open({ a: [middle - half, middle + half], y: [foot + 0.05, y + 2.15], cols: 2, frame: dark, door: true });
    } else if (front === 'gallery') galleryFront(run.wall, a, y);
    else if (!front) openFront(run, a, y, k);
  }

  // --- Galleries, balconies and their guards --------------------------------------------------------------------
  const gaps: { u: number; v: number; y: number; r: number }[] = [];
  for (const stair of [...(data.stairs ?? [])]) {
    const [u0, u1, v0, v1] = stair.at, alongU = stair.arrive.endsWith('u');
    const inner = ((alongU ? ['-v', '+v'] : ['-u', '+u']) as Side[])
      .find((side) => { const [nu, nv] = NORMALS[side]; return [1, stair.to].some((k) => plan.floorAt((u0 + u1) / 2 + nu * ((u1 - u0) / 2 + 0.4), (v0 + v1) / 2 + nv * ((v1 - v0) / 2 + 0.4), level(k))); }) ?? '-u';
    const [nu, nv] = NORMALS[inner], sign = stair.arrive.startsWith('+') ? 1 : -1;
    const end = alongU ? (sign > 0 ? u1 : u0) : sign > 0 ? v1 : v0, start = end - sign * 0.65;
    // The first step meets the ground where the flight begins, on the side away from the building.
    const foot = end - sign * 1.4, outer = alongU ? (nv > 0 ? v0 + 0.65 : v1 - 0.65) : nu > 0 ? u0 + 0.65 : u1 - 0.65;
    const base = plan.ground(alongU ? foot : outer, alongU ? outer : foot);
    const levels = [base];
    for (let k = 0; k <= stair.to; k++) if (level(k) > base + 2.2) levels.push(level(k));
    switchback(plan, { at: stair.at, arrive: stair.arrive, inner, levels, landing: 1.3, half: 1.2, tread: pipe, slab: concrete, steel: pipe, guard: concrete });
    for (const y of levels.slice(1)) gaps.push(alongU ? { u: start, v: nv > 0 ? v1 : v0, y, r: 0.65 } : { u: nu > 0 ? u1 : u0, v: start, y, r: 0.65 });
  }
  if (data.front) for (const gap of data.front.gaps) gaps.push(gap);

  const heights = [...new Set(decks.flatMap(({ floors }) => floors))];
  for (const { at, floors, kind } of decks) if (kind !== 'bridge') for (const y of floors) plan.box(concrete, at, [y - (kind === 'gallery' ? 0.24 : 0.2), y], true, true);
  for (const y of heights) {
    for (const { side, at, a } of plan.deckEdges('gallery', y)) {
      const alongU = side.endsWith('v'), sign = side.startsWith('+') ? 1 : -1;
      const strip = (from: number, to: number) => {
        if (to - from < 0.1) return;
        const band = (material: typeof pipe, y0: number, y1: number, in0: number, in1: number, solid = false) => {
          const p = at - sign * in0, q = at - sign * in1, [lo, hi] = [Math.min(p, q), Math.max(p, q)];
          plan.box(material, alongU ? [from, to, lo, hi] : [lo, hi, from, to], [y0, y1], solid);
        };
        band(concrete, y - 0.42, y + 0.98, 0, 0.14, true);
        band(pipe, y + 1.13, y + 1.18, 0.05, 0.1);
        const posts = Math.max(1, Math.round((to - from) / 3.6));
        for (let i = 0; i <= posts; i++) {
          const p = from + 0.06 + (to - from - 0.12) * i / posts, q = at - sign * 0.075;
          plan.box(pipe, alongU ? [p - 0.02, p + 0.02, q - 0.02, q + 0.02] : [q - 0.02, q + 0.02, p - 0.02, p + 0.02], [y + 0.97, y + 1.14]);
        }
      };
      let from = a[0];
      const cuts = gaps.filter((g) => Math.abs(g.y - y) < 0.1 && Math.abs((alongU ? g.v : g.u) - at) < 0.5)
        .map((g): Span => { const c = alongU ? g.u : g.v; return [c - g.r, c + g.r]; }).filter(([p, q]) => q > a[0] && p < a[1]).sort((p, q) => p[0] - q[0]);
      for (const [p, q] of cuts) { strip(from, p); from = Math.max(from, q); }
      strip(from, a[1]);
    }
    for (const { side, at, a } of plan.deckEdges('balcony', y)) {
      const alongU = side.endsWith('v'), sign = side.startsWith('+') ? 1 : -1, [nu, nv] = NORMALS[OPPOSITE[side]], middle = (a[0] + a[1]) / 2;
      // The front is the edge across from the building.
      const front = [0.8, 1.3, 1.7, 2.2, 3, 3.6].some((d) => plan.top(alongU ? middle : at + nu * d, alongU ? at + nv * d : middle) > y + 0.5);
      const [lo, hi] = sign > 0 ? [at - 0.13, at] : [at, at + 0.13];
      const strip = (y0: number, y1: number, solid = false) => plan.box(paint, alongU ? [a[0], a[1], lo, hi] : [lo, hi, a[0], a[1]], [y0, y1], solid);
      if (front) {
        strip(y - 0.3, y + 0.12);
        const p = (t: number, h: number): Vec3 => { const [x, z] = plan.at(alongU ? t : (lo + hi) / 2, alongU ? (lo + hi) / 2 : t); return [x, asl(y + h), z]; };
        for (const h of [0.4, 0.73, 1.06]) site.beam(pipe, p(a[0], h), p(a[1], h), 0.045);
        for (const t of [a[0] + 0.1, a[1] - 0.1]) site.beam(pipe, p(t, 0.1), p(t, 1.06), 0.045);
        plan.collide(alongU ? [a[0], a[1], lo, hi] : [lo, hi, a[0], a[1]], [y, y + 1.06]);
      } else strip(y - 0.3, y + 1.06, true);
      const below = plan.ground(alongU ? middle : at, alongU ? at : middle);
      if (y - below < STOREY + 0.6 && y - below > 1.9) strip(below - 0.5, below + 0.95, true);
    }
  }

  data.front?.build(site, plan, { concrete, pipe, paint });
  const joints = Array.from({ length: 8 }, (_, k) => level(k - 1) + 2.36);
  plan.build({ wall: paint, roof, coping, glass, joint }, joints);
  for (const [u0, u1, v0, v1, n] of data.blocks) {
    if ((u1 - u0) * (v1 - v0) < 18) continue;
    const u = (u0 + u1) / 2, v = (v0 + v1) / 2, y = plan.top(u, v);
    if (Math.abs(y - level(n)) > 0.1) continue;
    plan.box(vent, [u - 0.45, u + 0.45, v - 0.35, v + 0.35], [y, y + 0.55]);
    const [x, z] = plan.at(u + 1.2, v + 0.8);
    site.column(vent, x, z, asl(y), asl(y + 0.8), 0.16);
  }
  for (const [u0, u1, v0, v1, height] of data.penthouses ?? []) plan.box(paint, [u0, u1, v0, v1], [plan.top((u0 + u1) / 2, (v0 + v1) / 2), height], true, true);
  plan.flush();
  return site.finish();
};

export const apartments: Record<string, FacadeBuilder> = {
  osm_brennan_hall_31816254: apartment(BRENNAN),
  osm_black_hall_31818990: apartment(BLACK),
  osm_goldberg_hall_31839247: apartment(GOLDBERG),
  osm_douglas_hall_31818467: apartment(DOUGLAS),
  osm_bldg_31817292: apartment(COURT_HALL),
};
