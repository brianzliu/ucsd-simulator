/** Matches on the real fields and courts, and what people do on the lawns and walks between classes. */
import * as THREE from 'three';
import { PLACES, anchorOf, type PlaceId } from '../../game/story/places';
import type { ColliderBox, DoorPortalWorld } from '../../types/world';
import { ColliderSpatialHash } from '../../game/physics';
import { Eye, peopleReady } from '../coast/cast';
import { groundAt } from '../landCover';
import { sampleElevation } from '../terrain';
import { sampleWalkingGround } from '../walkingGround';
import { Field, type Spot } from './athlete';
import { claimGround, inPlay } from './grounds';
import { Diamond } from './diamond';
import type { Scene } from './game';
import { Hoops } from './hoops';
import { GOLD, NAVY, SHORTS_MEN, SPORTY_WOMEN, TEAMS, WHITE, bibs, kit, paint } from './kits';
import { Frisbee, Outing, PhotoShoot, Queue, Slackline, Yoga, onlookers, picnic, stall, studyGroup } from './pastimes';
import { Tennis, Volleyball } from './rally';
import { Soccer } from './soccer';

/** Where everything is. Headings are the world direction of the scene's +v, in radians from south (+z) towards east. */
const E = Math.PI / 2, N = Math.PI;

export function buildCampusLife(colliders: readonly ColliderBox[], portals: readonly DoorPortalWorld[]): { group: THREE.Group; colliders: ColliderBox[]; update: (t: number) => void } {
  const root = new THREE.Group(), group = new Eye(), fixtures = new THREE.Group(), scenes: Scene[] = [], solids: ColliderBox[] = [];
  root.name = 'campus_life'; group.name = 'campus_life_people'; fixtures.name = 'campus_life_goals';
  group.userData.moves = true;
  root.add(group, fixtures);
  if (!peopleReady()) return { group: root, colliders: solids, update: () => {} };
  const grid = new ColliderSpatialHash(colliders, 12), near: ColliderBox[] = [];
  const quests = (Object.keys(PLACES) as PlaceId[]).map((id) => anchorOf(id, portals));

  /** Turf and court sheets lie a little above the ground that the district modules know about. */
  const raised = (lift: number) => (x: number, z: number): number => sampleElevation(x, z) + lift;
  const add = <S extends Scene>(scene: S): S => {
    const { field: { x, z, yaw }, ground: [u, v] } = scene;
    if (u) claimGround(x, z, yaw, u, v);
    scenes.push(scene); group.add(scene.group); for (const ball of scene.balls) scene.group.add(ball.mesh);
    return scene;
  };
  const solid = (field: Field, u: number, v: number, halfW: number, halfH: number, halfD: number, walkable = false): void => {
    const x = field.worldX(u, v), z = field.worldZ(u, v);
    solids.push({ id: `campus_life_${solids.length}`, cx: x, cy: field.ground(x, z) + halfH, cz: z, halfW, halfH, halfD, rotY: field.yaw, walkableTop: walkable });
  };
  /** The nearest place to the one asked for with nothing standing in it. */
  const clear = (x: number, z: number, radius: number, on: 'lawn' | 'paved', slide = false): [number, number] => {
    // A stall only slides along its side of the walk, so the middle stays open.
    for (let r = 0; r < (slide ? 60 : 26); r += 1.5) for (let k = 0; k < (r ? 12 : 1); k += slide ? 6 : 1) {
      const px = x + Math.sin(k * 0.5236) * r, pz = z + Math.cos(k * 0.5236) * r, y = sampleWalkingGround(px, pz);
      if (quests.some((q) => Math.hypot(q.x - px, q.z - pz) < radius + 2.5) || inPlay(px, pz)) continue;
      // The middle and the edge have to be on the same kind of ground, and level.
      if ([0, 1, 2, 3, 4].some((i) => { const ex = px + (i ? Math.sin(i * E) * radius * 0.8 : 0), ez = pz + (i ? Math.cos(i * E) * radius * 0.8 : 0); return (groundAt(ex, ez)?.kind ?? on) !== on || Math.abs(sampleWalkingGround(ex, ez) - y) > 0.1 + radius * 0.09; })) continue;
      grid.queryRadius(px, pz, radius, near);
      const hit = near.some((c) => {
        if (c.cy + c.halfH < y + 0.25 || c.cy - c.halfH > y + 2.4) return false;
        const dx = px - c.cx, dz = pz - c.cz, cs = Math.cos(c.rotY), sn = Math.sin(c.rotY);
        return Math.hypot(Math.max(0, Math.abs(dx * cs - dz * sn) - c.halfW), Math.max(0, Math.abs(dx * sn + dz * cs) - c.halfD)) < radius;
      });
      if (!hit) return [px, pz];
    }
    return [x, z];
  };
  const spot = (x: number, z: number, radius: number, yaw = 0, on: 'lawn' | 'paved' = 'lawn'): Field => { const [px, pz] = clear(x, z, radius, on); return new Field(px, pz, yaw, sampleWalkingGround); };
  const goals = (field: Field, half: number, wide = 3.66, high = 2.44): void => {
    const white = paint(0xf1f1ec, 0.5), net = paint(0xdfe4e6, 1, { transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false });
    for (const s of [-1, 1]) {
      const g = new THREE.Group(), bar = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material = white): void => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = m === white; g.add(b); };
      for (const u of [-wide, wide]) { bar(0.12, high, 0.12, u, high / 2, 0); bar(0.07, 0.07, 1.8, u, 0.04, s * 0.9); bar(0.01, high, 1.8, u, high / 2, s * 0.9, net); solid(field, u, s * half, 0.1, high / 2, 0.1); }
      bar(wide * 2 + 0.12, 0.12, 0.12, 0, high, 0); bar(wide * 2, 0.07, 0.07, 0, 0.04, s * 1.8); bar(wide * 2, high, 0.01, 0, high / 2, s * 1.8, net); bar(wide * 2, 0.01, 1.8, 0, high, s * 0.9, net);
      g.position.set(field.worldX(0, s * half), field.floor(0, s * half), field.worldZ(0, s * half)); g.rotation.y = field.yaw;
      fixtures.add(g);
    }
  };

  /** White lines of a football pitch, laid along the ground. */
  const lines = (field: Field, a: number, b: number, scale = 1): void => {
    const at: number[] = [], strip = (points: [number, number][]): void => {
      for (let i = 1; i < points.length; i++) {
        const [pu, pv] = points[i - 1], [qu, qv] = points[i], l = Math.hypot(qu - pu, qv - pv), n = Math.ceil(l / 1.5), wu = -(qv - pv) / l * 0.055, wv = (qu - pu) / l * 0.055;
        for (let k = 0; k < n; k++) {
          const corner = (t: number, s: number): number[] => { const u = pu + (qu - pu) * t + wu * s, v = pv + (qv - pv) * t + wv * s; return [field.worldX(u, v), field.floor(u, v) + 0.012, field.worldZ(u, v)]; };
          const [c0, c1, c2, c3] = [corner(k / n, 1), corner((k + 1) / n, 1), corner((k + 1) / n, -1), corner(k / n, -1)];
          at.push(...c0, ...c1, ...c2, ...c0, ...c2, ...c3);
        }
      }
    };
    const box = (w: number, s: number, d: number): [number, number][] => [[-w, s * b], [-w, s * (b - d)], [w, s * (b - d)], [w, s * b]];
    strip([[-a, -b], [a, -b], [a, b], [-a, b], [-a, -b]]); strip([[-a, 0], [a, 0]]);
    strip(Array.from({ length: 37 }, (_, i) => [Math.sin(i / 18 * Math.PI) * 9.15 * scale, Math.cos(i / 18 * Math.PI) * 9.15 * scale]));
    for (const s of [-1, 1]) { strip(box(20.15 * scale, s, 16.5 * scale)); strip(box(9.16 * scale, s, 5.5 * scale)); }
    const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(at.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const mesh = new THREE.Mesh(geometry, paint(0xf0f1ea, 0.95, { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    mesh.receiveShadow = true;
    fixtures.add(mesh);
  };

  // ---- Matches ----
  const women = SPORTY_WOMEN, men = SHORTS_MEN;
  const stadium = new Field(-183.5, -965.5, 0, raised(0.18));
  goals(stadium, 51);
  lines(stadium, 26, 51);
  const final = add(new Soccer({ name: 'triton_soccer', field: stadium, half: [26, 51], count: 11, referee: true, sides: [{ team: TEAMS.tritonSoccer, keeper: 0xe5752e }, { team: TEAMS.irvineSoccer, keeper: 0x3f9a5a }] }));
  add(onlookers('soccer_side', stadium, row(29.5, -18, 9, 2.1), final.balls[0], false));

  const rimac = new Field(-157, -639, 0, raised(0.12));
  const club = add(new Soccer({ name: 'rimac_soccer', field: rimac, half: [27, 49], count: 7, sides: [{ team: TEAMS.clubGold, keeper: 0x4aa06a }, { team: TEAMS.clubBlue, keeper: 0xdd6b3a }] }));
  add(onlookers('rimac_side', rimac, row(-31, 8, 6, 1.7), club.balls[0], true));
  goals(rimac, 49.5);

  const warren = new Field(628, 146, E, sampleWalkingGround);
  const pickup = add(new Soccer({ name: 'warren_soccer', field: warren, half: [22, 36], count: 7, sides: [{ team: TEAMS.recRed, keeper: 0x8ac04a }, { team: TEAMS.recWhite, keeper: 0xe2a33a }] }));
  goals(warren, 36, 2.5, 2.1);
  lines(warren, 22, 36, 0.7);
  add(onlookers('warren_side', warren, row(26, -4, 6, 1.8), pickup.balls[0], true));

  const west = new Field(-482, 468.2, 0, raised(0.11));
  add(new Soccer({ name: 'muir_soccer', field: west, half: [30, 53], count: 7, sides: [{ team: TEAMS.recGreen, keeper: 0xe5752e }, { team: TEAMS.recCream, keeper: 0x7c4aa0 }] }));

  const home = new Field(1056, 5, Math.atan2(6, -18), sampleWalkingGround), dug = (x: number, z: number): Spot => home.local(x, z);
  add(new Diamond({
    name: 'triton_baseball', kind: 'baseball_player', field: home, base: 27.43, mound: 18.44, fence: 88,
    teams: [TEAMS.tritonBaseball, TEAMS.beachBaseball],
    dugouts: [{ from: dug(1031.6, -10.6), to: dug(1036.8, 1.6), out: dug(1040, -4), heading: headingTo(home, 1034, -4, 1058, -12) }, { from: dug(1076.4, 12), to: dug(1088, 6.4), out: dug(1079, 3), heading: headingTo(home, 1082, 9, 1066, -16) }],
  }));

  // Where the chalk lines meet on the aerial, clear of the padded wall.
  const plate = new Field(-242.6, -528.2, Math.atan2(35, -33), sampleWalkingGround);
  add(new Diamond({
    name: 'triton_softball', kind: 'softball_player', field: plate, base: 18.29, mound: 13.11, fence: 60, softball: true,
    teams: [TEAMS.tritonSoftball, TEAMS.fullertonSoftball],
    dugouts: [{ from: { u: 13, v: 3 }, to: { u: 19, v: 10 }, out: { u: 13, v: 8 }, heading: -0.7 }, { from: { u: -13, v: 3 }, to: { u: -19, v: 10 }, out: { u: -13, v: 8 }, heading: 0.7 }],
  }));

  const court = (x: number, z: number, yaw = 0, lift = 0.1): Field => new Field(x, z, yaw, raised(lift));
  const whites = (n: number, woman: boolean, top = WHITE) => kit(bibs(woman ? women : men, top, NAVY, woman ? 0x2a3550 : WHITE, false), n);
  add(new Tennis('tennis_a', court(-534.4, 368.1), [whites(0, true), whites(2, true, 0xc8566b)]));
  add(new Tennis('tennis_b', court(-498.4, 368.1), [whites(1, false), whites(0, false, 0x2f7f86)]));
  add(new Tennis('tennis_c', court(-461.6, 368.1), [whites(3, true, NAVY), whites(2, false, GOLD)]));

  const sand = (seed: number) => [0, 1].map((t) => [0, 1].map((i) => kit(bibs(i ? women : men, [0xd9583b, 0x2f7f9f, 0xe2b13c, 0x5c8f4a][(seed + t) % 4], WHITE, [0x20304a, 0x24262b][i]), seed + t * 3 + i)));
  add(new Volleyball('muir_volley', court(-422.4, 365.1), sand(0)));
  add(new Volleyball('erc_volley', court(-554.8, -231), sand(2), [3.6, 7.6]));

  const run = (name: string, field: Field, half: [number, number], n: number, a = 0xd8d6cf, b = 0x3b4a5e) => add(new Hoops({ name, field, kind: 'hooper', half, rim: half[1] - 1.12, teams: [0, 1].map((t) => Array.from({ length: n }, (_, i) => kit(bibs(i === 1 ? women : men, t ? b : a, light(t ? b : a) ? 0x20242c : WHITE, t ? b : a), i + t * 4))) as unknown as [never, never] }));
  run('muir_hoops', court(-405.4, 397.3), [7.2, 13.25], 3);
  run('sixth_hoops', court(-538.7, 97, E), [7.6, 13.8], 5, 0xe2a33a, 0x2d3e66);
  run('marshall_hoops', court(-425, -460), [7.15, 13.7], 4, 0xb23a34, 0xdfe3e6);

  // ---- Lawns ----
  add(new Frisbee('marshall_disc', spot(-392, -110, 9)));
  add(new Frisbee('matthews_disc', spot(226, 226, 7), 5, 6.5, 0xe5752e));
  add(new Frisbee('seventh_disc', spot(-512, -522, 9), 4, 7.5, 0x4a9bd0));
  add(new Yoga('sixth_yoga', spot(-376, 90, 6, E)));
  add(new Yoga('health_yoga', spot(48, 554, 6, N), 2, 4));
  add(new Slackline('marshall_slackline', spot(-366, -132, 6)));
  add(picnic('marshall_picnic', spot(-376, -92, 2)));
  add(picnic('matthews_picnic', spot(229, 210, 2), 3, 0x3a6fb0));
  add(new Frisbee('sungod_disc', spot(-246, 276, 9), 4, 8, 0x4a9bd0));
  add(picnic('sungod_picnic', spot(-222, 256, 2), 4, 0x4f7f4a));
  add(picnic('sungod_picnic_b', spot(-262, 297, 2), 3));
  add(picnic('seventh_picnic', spot(-528, -508, 2), 5, 0xc79a3a));
  add(picnic('sixth_picnic', spot(-470, 94, 2), 3, 0x6a4a86));
  add(picnic('north_picnic', spot(460, -282, 2), 4, 0x2f7f86));

  // ---- Walks and squares ----
  const table = (scene: Scene): void => { solid(scene.field, 0, 0, 0.55, 0.37, 0.55); add(scene); };
  table(studyGroup('geisel_study', spot(34, 84, 1.8, 0, 'paved')));
  table(studyGroup('warren_study', spot(240, 2, 1.8, 0, 'paved'), 3));
  table(studyGroup('revelle_study', spot(-268, 716, 1.8, 0, 'paved')));
  table(studyGroup('muir_study', spot(-432, 238, 1.8, 0, 'paved'), 3));
  table(studyGroup('health_study', spot(34, 604, 1.8, 0, 'paved'), 4));
  const booth = (name: string, x: number, z: number, yaw: number, text: string, color: number, trim?: number): Field => { const [px, pz] = clear(x, z, 1.35, 'paved', name !== 'stall_coffee'), f = new Field(px, pz, yaw, sampleWalkingGround); solid(f, 0, 0, 0.93, 0.37, 0.38); add(stall(name, f, text, color, trim)); return f; };
  booth('stall_surf', 4.2, 112, E, 'Surf Club', 0x2f7f9f);
  booth('stall_robot', 4.2, 122, E, 'Robotics|Team', 0x3b3f4a, GOLD);
  booth('stall_dance', 4.2, 132, E, 'Dance|Crew', 0xa8436a);
  booth('stall_tutor', 11.8, 164, -E, 'Free|Tutoring', 0x3f7f4f);
  booth('stall_blood', 11.8, 172, -E, 'Blood Drive', 0xb23a34);

  const walk = (name: string, points: readonly (readonly [number, number])[], spec: ConstructorParameters<typeof Outing>[3]): void => {
    const xs = points.map((p) => p[0]), zs = points.map((p) => p[1]), mx = (Math.min(...xs) + Math.max(...xs)) / 2, mz = (Math.min(...zs) + Math.max(...zs)) / 2;
    add(new Outing(name, new Field(mx, mz, 0, sampleWalkingGround), points.map(([x, z]) => ({ u: x - mx, v: z - mz })), spec));
  };
  walk('library_tour', [[7, 104], [7, 136], [8, 205], [8, 235], [8, 285], [9, 333]], { kind: 'tour', count: 10, pace: 1.1, side: -1.6 });
  walk('ridge_run', [[-288, -636], [-287, -605], [-286, -566], [-285, -536], [-283, -485], [-282, -420]], { kind: 'run', count: 6, pace: 3.3, side: 2 });
  walk('warren_run', [[163, -13], [232, -14], [332, -15]], { kind: 'run', count: 4, pace: 3.1, side: 1.8 });
  walk('warren_dog', [[352, 15], [260, 14.6], [170, 14]], { kind: 'dog', count: 1, pace: 1.2, side: 1.2 });
  walk('revelle_dog', [[-346, 874], [-308, 873], [-268, 872], [-269, 780]], { kind: 'dog', count: 1, pace: 1.15, side: 1 });
  walk('geisel_dog', [[-6, 102], [-30, 103], [-52, 104]], { kind: 'dog', count: 1, pace: 1.1, side: -1.4 });
  walk('medical_dog', [[1169, 322], [1207, 294], [1247, 266], [1280, 253]], { kind: 'dog', count: 1, pace: 1.1, side: 1 });

  add(new PhotoShoot('geisel_photo', spot(-6, 56, 2, 0, 'paved'), 2, 5));
  add(new PhotoShoot('sungod_photo', spot(-222, 268, 2, E, 'paved'), 1));
  add(new PhotoShoot('warren_photo', spot(330, 5, 2, 0, 'paved'), 1));
  // A queue for the coffee cart on Price Center Plaza, and one for the last tickets on Library Walk.
  const cart = booth('stall_coffee', 84, 196, 0, 'Coffee|Cart', 0x6b4a33, WHITE), tickets = booth('stall_game', 11.8, 240, -E, 'Tritons v USC|Tonight', NAVY, GOLD);
  for (const [name, f, n] of [['coffee_queue', cart, 6], ['ticket_queue', tickets, 4]] as const) add(new Queue(name, new Field(f.worldX(0.5, 1.9), f.worldZ(0.5, 1.9), f.yaw + Math.PI, sampleWalkingGround), n));

  root.userData.places = scenes.map(({ name, field: { x, z, yaw } }) => ({ name, x, z, yaw }));
  return { group: root, colliders: solids, update: playing(group, scenes) };
}

/** Kept apart from the build, so that its grid of colliders can go. */
function playing(eye: Eye, scenes: readonly Scene[]): (t: number) => void {
  let last = -1;
  const from = (x: number, z: number): number => eye.distance({ x, y: eye.at.y, z });
  return (t) => {
    const dt = last < 0 ? 0 : Math.min(0.1, t - last);
    last = t;
    if (dt > 0) for (const scene of scenes) scene.update(dt, from);
  };
}

/** A row of places along one side of a pitch, a little uneven. */
function row(u: number, v: number, count: number, gap: number): Spot[] {
  return Array.from({ length: count }, (_, i) => ({ u: u + Math.sign(u) * ((i * 37) % 10) * 0.12, v: v + i * gap + ((i * 53) % 10) * 0.06 }));
}
/** Heading within a field from one place in the world towards another. */
function headingTo(field: Field, x: number, z: number, tx: number, tz: number): number {
  const a = field.local(x, z), b = field.local(tx, tz);
  return Math.atan2(b.u - a.u, b.v - a.v);
}

const light = (hex: number): boolean => ((hex >> 16) * 0.3 + (hex >> 8 & 255) * 0.6 + (hex & 255) * 0.1) > 130;
