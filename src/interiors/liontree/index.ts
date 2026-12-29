/** LionTree Arena on game night: UC San Diego against USC. Built when somebody walks in and thrown away when they leave. */
import { isTouch } from '../../ui/touch';
import * as THREE from 'three';
import { computeTimeOfDayLighting } from '../../engine/lighting';
import type { ArenaSound } from '../../game/arenaSound';
import type { StudentController } from '../../game/player';
import type { TimeOfDayLighting } from '../../types/engine';
import type { ColliderBox, DoorPortalWorld, WorldCoord } from '../../types/world';
import { Eye } from '../../world/coast/cast';
import type { InteriorCellHandle } from '../../world/interiorBridge';
import { Field } from '../../world/campusLife/athlete';
import { Hoops, type HoopsEvent } from '../../world/campusLife/hoops';
import { LONG_MEN, NUMBERS, REFEREE, TEAMS, WHITE, NAVY, GOLD, CARDINAL, USC_GOLD, kit } from '../../world/campusLife/kits';
import type { MatchState } from '../../world/campusLife/match';
import { Company, Outing, type Sitter } from '../../world/campusLife/pastimes';
import { HALF_L, HALF_W, RIM } from './graphics';
import { CONCOURSE, STUDENT_SECTION, buildHall, type Seat } from './hall';
import { BoardShow, type ClipName } from './show';
import { Bench, CheerSquad, Confetti, type Benched } from './spirit';
import { Stands } from './stands';

/** The room stands over the real building, high enough that nothing outside shows. */
const PLACE = { x: -145, y: 100, z: -459 }, YAW = Math.PI;

/** The first visit walks in on the end of the first half, so that halftime is near. Later ones find the game as it was left. */
let game0: MatchState = {
  stage: 'play', half: 1, clock: 150, score: [31, 29], fouls: [6, 5], timeouts: [3, 3],
  tally: [{ made: 11, tries: 24, threes: 4, boards: 14, points: [6, 9, 4, 12, 0] }, { made: 10, tries: 23, threes: 3, boards: 12, points: [11, 5, 6, 3, 4] }],
};
const HUDDLES = [{ u: 7, v: -9.8 }, { u: 7, v: 9.8 }] as const, DOORS = [{ u: 18.6, v: 27.2 }, { u: 14.4, v: 27.2 }] as const, CORNER = { u: 10, v: 22.8 };

export function openLionTree(sound: ArenaSound, say: (title: string, text: string) => void): InteriorCellHandle {
  const { x: X, y: Y, z: Z } = PLACE, colliders: ColliderBox[] = [], group = new THREE.Group(), room = new THREE.Group(), eye = new Eye();
  group.name = 'liontree_arena'; group.add(room, eye);
  room.position.set(X, Y, Z); room.rotation.y = YAW;
  // The room is turned half round, so its own axes run against those of the world.
  const world = (x: number, y: number, z: number): WorldCoord => ({ x: X - x, y: Y + y, z: Z - z });
  const hall = buildHall((x0, x1, y0, y1, z0, z1, options) => {
    const c = world((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    colliders.push({ id: `liontree_${colliders.length}`, cx: c.x, cy: c.y, cz: c.z, halfW: (x1 - x0) / 2, halfH: (y1 - y0) / 2, halfD: (z1 - z0) / 2, rotY: 0, walkableTop: false, ...options });
  });
  room.add(hall.group);

  // Empty places to sit are next to the aisles, five rows apart, and two in the front row on the floor.
  const free = hall.seats.filter((s) => s.aisle && s.row % 5 === 2);
  const stands = new Stands(hall.seats, () => false);
  room.add(stands.group);

  // ---- The game ----
  const field = new Field(X, Z, YAW, () => Y), paper = new Confetti();
  room.add(paper.mesh);
  let camera = 0;
  const game = new Hoops({
    name: 'liontree', field, kind: 'arena_player', half: [HALF_W, HALF_L], rim: RIM, dunks: true,
    teams: [0, 1].map((t) => Array.from({ length: 5 }, (_, i) => kit(t ? TEAMS.trojanHoops : TEAMS.tritonHoops, i, { scale: 1.02 + ((i * 3 + t) % 5) * 0.012 }))) as unknown as [never, never],
    official: { look: REFEREE, from: game0, bench: HUDDLES, doors: DOORS, corner: CORNER },
    onEvent: (event, team) => react(event, team),
  });
  const match = game.match!, show = new BoardShow(match), squad = new CheerSquad(field, game.ball);
  const TEAM = ['UC SAN DIEGO', 'USC'], swing = [0, 0], shooter = (): string => `NO. ${NUMBERS[game.star]}`;
  /** One moment of the game for the crowd, the squad, the benches, the big screen and the ears. */
  function react(event: HoopsEvent, team: number): void {
    const cheer = (strength: number, seconds: number): void => { stands.rouse(team, strength, seconds); sound.cheer(team ? strength * 0.35 : strength, seconds); if (team === 0) squad.react('cheer', seconds); else if (strength > 0.9) squad.react('sorry', 2.5); };
    const clip = (name: ClipName, text = ''): void => show.play(name, team, text), drop = (): void => { sound.swish(camera); swing[team ? 0 : 1] = 1; };
    switch (event) {
      case 'bounce': sound.bounce(camera); break;
      case 'score': drop(); cheer(0.55, 2.4); break;
      case 'three': drop(); cheer(1, 4); benches.cheer(team, 4); clip('three', `${shooter()} FROM DOWNTOWN`); break;
      case 'dunk': sound.rim(camera); cheer(1, 4.5); benches.cheer(team, 4); clip('dunk', `${shooter()} BRINGS IT DOWN`); break;
      case 'point': drop(); cheer(0.4, 1.6); break;
      case 'miss': sound.rim(camera); if (game.atLine === 1) { stands.rouse(0, 0.7, 2); sound.cheer(0.7, 2); } break;
      case 'steal': cheer(0.6, 2); clip('steal', `${TEAM[team]} BALL`); break;
      case 'tip': clip('tip', `${TEAM[team]} BALL`); break;
      case 'shot': if (team === 0) stands.rouse(0, 0.25, 1.2); break;
      case 'whistle': sound.whistle(); break;
      case 'foul': clip('foul', `TEAM FOUL ${match.fouls[1 - team]}   ·   2 FREE THROWS FOR ${TEAM[team]}`); break;
      case 'violation': show.play('violation', 1 - team, `30 SECONDS WITHOUT A SHOT   ·   ${TEAM[1 - team]} BALL`); break;
      case 'buzzer': sound.horn(); show.play('horn', 0, match.half === 1 ? 'END OF THE HALF' : 'TIME!'); break;
      case 'timeout': sound.horn(); break;
      case 'half': stands.rouse(0, 0.6, 5); sound.cheer(0.6, 5); break;
      case 'final': if (team === 0) paper.start(); stands.rouse(team, 1, team ? 14 : 34); sound.cheer(team ? 0.4 : 1, team ? 9 : 26); break;
      case 'start': paper.stop(); break;
    }
  }

  // ---- Benches, table, front row and staff ----
  const bench: Benched[] = [], guests: Sitter[] = [], staff: Sitter[] = [], subs = [0, 0];
  for (const c of hall.chairs) {
    const at = { u: c.x, v: c.z }, seated = { at, heading: c.yaw, pose: 'sit' as const, seat: 0.45 };
    if (c.use === 'triton' || c.use === 'trojan') {
      const team = c.use === 'triton' ? 0 : 1, n = subs[team]++;
      if (n < 7) bench.push({ at, heading: c.yaw, seat: 0.45, team, kind: 'arena_player', look: kit(team ? TEAMS.trojanHoops : TEAMS.tritonHoops, 5 + n) });
    } else if (c.use === 'table') staff.push({ ...seated, kind: 'arena_staff', pose: 'laptop', look: { template: LONG_MEN[Math.round(c.z + 4) % 6], top: 0x24262b } });
    else if (guests.length < 22) guests.push({ ...seated, kind: guests.length % 7 === 5 ? 'usc_fan' : 'fan', chat: guests.length % 3 === 0, look: guests.length % 7 === 5 ? { top: [CARDINAL, USC_GOLD][guests.length % 2] } : { top: [NAVY, GOLD, WHITE][guests.length % 3], cap: guests.length % 5 === 0 ? NAVY : null } });
  }
  bench.push({ at: { u: 9.1, v: -6.4 }, heading: -Math.PI / 2, team: 0, kind: 'arena_staff', look: { template: 'south_m3', bag: null, cap: null } }, { at: { u: 9.1, v: 6.4 }, heading: -Math.PI / 2, team: 1, kind: 'arena_staff', look: { template: 'white_m3', top: 0x5f0f18, bag: null } });
  const benches = new Bench(field, bench, DOORS, HUDDLES, CORNER, game.ball);
  for (const s of [-1, 1]) staff.push({ at: { u: s * 2.1, v: s * (HALF_L + 2.2) }, heading: s > 0 ? Math.PI : 0, kind: 'photographer', pose: 'stand', stance: 'camera', watch: game.ball, look: { bag: null } });
  const up = new Field(X, Z, YAW, () => Y + CONCOURSE);
  const lobby: Sitter[] = [
    { at: { u: -2.2, v: -31.6 }, heading: 0.5, kind: 'arena_staff', look: { top: NAVY, cap: GOLD } }, { at: { u: 15, v: -31.2 }, heading: Math.PI, kind: 'queuing', pose: 'phone' }, { at: { u: 15.9, v: -30.6 }, heading: Math.PI, kind: 'fan', look: { top: GOLD } }, { at: { u: -15, v: -31.2 }, heading: Math.PI, kind: 'queuing' }, { at: { u: -14.2, v: -30.5 }, heading: Math.PI, kind: 'usc_fan', look: { top: CARDINAL } },
    { at: { u: -15.6, v: -32.9 }, heading: 0, kind: 'arena_staff', look: { top: NAVY } }, { at: { u: 14.6, v: -32.9 }, heading: 0, kind: 'arena_staff', look: { top: NAVY } },
    { at: { u: 7, v: -28.6 }, heading: 0, kind: 'fan', pose: 'crossed', look: { top: NAVY } }, { at: { u: 8, v: -28.5 }, heading: -0.3, kind: 'fan', chat: true, look: { top: WHITE } }, { at: { u: 26.4, v: 2 }, heading: -Math.PI / 2, kind: 'fan', pose: 'crossed' }, { at: { u: -26.4, v: -9 }, heading: Math.PI / 2, kind: 'usc_fan', pose: 'stand', look: { top: CARDINAL } }, { at: { u: 4, v: 28.7 }, heading: Math.PI, kind: 'fan', pose: 'wave', look: { top: GOLD } },
  ];
  const stroll = new Outing('liontree_stroll', up, [{ u: 28, v: -26 }, { u: 28, v: 30 }, { u: 0, v: 31 }, { u: -28, v: 30 }, { u: -28, v: -26 }], { kind: 'stroll', count: 8, pace: 1.15 });
  const front = new Company('liontree_guests', field, guests, 20);
  const scenes = [game, benches, squad, front, new Company('liontree_staff', field, staff, 20), new Company('liontree_lobby', up, lobby, 34), stroll];
  for (const scene of scenes) { eye.add(scene.group); for (const ball of scene.balls) scene.group.add(ball.mesh); }

  // ---- Doors and seats ----
  const spot = (id: string, action: string, at: WorldCoord, yaw: number): DoorPortalWorld => ({ spec: { id, buildingId: 'rimac_arena', label: action, action, localOffset: [0, 0, 0], facingYawRad: yaw, interiorSceneId: 'liontree_arena', spawnPointId: id, status: 'ready' }, buildingName: 'LionTree Arena', worldPos: at, worldYawRad: yaw });
  const skip = spot('liontree_skip', match.aheadLabel, world(0, 0, 0), 0);
  const places = new Map<string, Seat>(), portals = [spot('liontree_exit', 'Leave LionTree Arena', world(0, CONCOURSE, -33), 0)];
  free.forEach((seat, i) => {
    const id = `liontree_seat_${i}`;
    const action = seat.section === STUDENT_SECTION ? 'Sit in the student section' : 'Take a seat';
    places.set(id, seat);
    portals.push(spot(id, action, world(seat.x, seat.y, seat.z), seat.yaw + YAW));
  });
  for (const z of [-10.4 + 22 * 0.9, -10.4 + 23 * 0.9]) { const seat: Seat = { x: -10.1, y: 0, z, yaw: Math.PI / 2, section: -1, row: 0, aisle: { x: -9, z } }, id = `liontree_floor_${places.size}`; places.set(id, seat); portals.push(spot(id, 'Take a seat by the court', world(-10.1, 0, z), seat.yaw + YAW)); }

  let sway = 0, chant = 0, quiet = 25, stomps = -1;
  squad.onBeat = (n) => { if (squad.mode === 'show' || squad.mode === 'win') sound.beat(n); };
  hall.screen.map = show.texture;
  /** Puts the squad, the benches and the house in step with the clock. */
  const direct = (dt: number): void => {
    const { stage, since, left, winner } = match, ours = game.atLine === 0, rest = stage !== 'play';
    squad.set(stage === 'timeout' || stage === 'overtime' ? (since > 2 && left > 7 ? 'show' : 'watch') : stage === 'halftime' ? (since > 7 && left > 50 ? 'show' : 'watch') : stage === 'final' ? (winner === 0 && since > 1 && since < 48 ? 'win' : 'watch') : ours ? 'sign' : 'watch');
    for (const t of [0, 1]) benches.doing[t] = stage === 'halftime' ? (left > 45 ? 'off' : 'sit') : stage === 'final' ? (since > 36 ? 'off' : 'up') : stage === 'timeout' || stage === 'overtime' ? 'up' : ours && t === 0 ? 'sign' : 'sit';
    if (stage === 'final' && since < 20) benches.cheer(winner, 0.5);
    stands.signing = ours;
    front.people.forEach((p, i) => { if (guests[i].kind === 'fan' && !guests[i].chat) { p.pose = ours && i % 6 ? 'trident' : 'sit'; p.who?.resting(p.pose); } });
    if (game.atLine === 1) { stands.rouse(0, 0.45, 0.5); }
    // Now and then the house asks for a stop.
    if (!rest && game.attacking === 1 && game.atLine < 0 && (quiet -= dt) < 0) { quiet = 40 + Math.random() * 30; chant = 5; show.play('defense'); squad.react('defense', 5); stands.rouse(0, 0.55, 5); }
    if (chant > 0) { chant -= dt; const n = Math.floor(chant * 1.9); if (n !== stomps) { stomps = n; sound.stomp(3 - (n % 4)); } }
  };
  // For scripts that look at one moment of the game.
  group.userData = { game, show, squad };
  say('LionTree Arena', `Follow the Student Section sign from the lobby, or take a seat down a side aisle.${isTouch() ? '' : ' Hold U for the trident.'}`);
  return {
    interiorSceneId: 'liontree_arena', title: 'LionTree Arena', note: 'UC San Diego v USC', group, colliders, exitPortals: portals,
    spawnCoord: world(0, CONCOURSE, -30.6), spawnYawRad: YAW,
    interact(portal: DoorPortalWorld, player: StudentController): boolean {
      if (portal === skip) { game.skip(); return true; }
      const seat = places.get(portal.spec.id);
      if (!seat) return false;
      const stand = seat.aisle!;
      player.takeSeat({ at: world(seat.x, seat.y, seat.z), yaw: seat.yaw + YAW, seat: 0.45, stand: world(stand.x, seat.y, stand.z), next: skip });
      say('Seated', 'Start walking to get up again.');
      return true;
    },
    update(dt, time): void {
      const { x, z } = eye.at, away = (px: number, pz: number): number => Math.hypot(px - x, pz - z);
      camera = Math.max(0, 1 - Math.hypot(game.ball.mesh.position.x - x, game.ball.mesh.position.z - z) / 40);
      sound.update();
      if (Math.random() < dt * 0.8) sound.squeak(camera);
      stands.update(dt, time);
      for (const scene of scenes) scene.update(dt, away);
      direct(dt);
      paper.update(dt);
      skip.spec.action = match.aheadLabel;
      show.update(dt, { attacking: game.attacking, atLine: game.atLine });
      for (const clock of hall.clocks) clock.draw(match.stage === 'play' ? match.clock : match.left, match.stage === 'play' && !match.shotOff ? match.shot : null);
      sway += dt * 13;
      hall.nets.forEach((net, i) => { swing[i] = Math.max(0, swing[i] - dt * 1.7); net.scale.set(1 + swing[i] * 0.16 * Math.sin(sway), 1 - swing[i] * 0.3 * Math.abs(Math.sin(sway * 0.7)), 1 + swing[i] * 0.16 * Math.cos(sway)); });
    },
    lighting: (): TimeOfDayLighting => ({
      ...computeTimeOfDayLighting(12.5), sunDirection: [0.16, 0.97, 0.18], sunColor: 0xfffbf4, sunIntensity: 1.85, ambientSkyColor: 0xf1f4f8, ambientGroundColor: 0xb7a894, ambientIntensity: 1.5,
    }),
    hint: () => game.atLine === 0 ? { key: 'U', text: 'Hold up the trident' } : null,
    dispose(): void { game0 = match.state(); sound.stop(); show.texture.dispose(); paper.dispose(); for (const scene of scenes) scene.dispose(); stands.dispose(); hall.dispose(); },
  };
}
