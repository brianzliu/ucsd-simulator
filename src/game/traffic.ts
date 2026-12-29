import * as THREE from 'three';
import {
  createVehiclePaintMaterial,
  getVehicleMaterialLibrary,
} from '../engine/vehicleMaterials';
import { bystanders, visitor } from './bystanders';
import { Crowd, deterministicRand } from './crowd/crowd';
import { type CompiledRoute, compileRoute, sampleRoute } from './routes';
import { clearAhead, Transit } from './transit/transit';
import type { PedestrianState, TrafficVehicleState } from '../types/game';
import type { ColliderBox, PathSpec, WorldCoord } from '../types/world';
import { PATHS } from '../world/campusData';
import { sampleElevation } from '../world/terrain';

interface VehicleAgent {
  state: TrafficVehicleState;
  route: CompiledRoute;
  distanceAlong: number;
  direction: 1 | -1;
  laneOffset: number;
  /** The opposite carriageway of a divided street, taken at the end of a one-way route. */
  returnRoute?: CompiledRoute;
  pauseTimer: number;
  group: THREE.Group;
  wheels: THREE.Mesh[];
  /** Metres per second right now; `state.speedMps` is what it likes to do. */
  pace: number;
  /** Middle to bumper. */
  reach: number;
}

/** Middle of a driving lane, in metres right of the road's centreline. Lane 0 is the one next to the kerb. */
function laneOffsetFor({ road, widthMeters }: PathSpec, lane: number): number {
  const half = widthMeters / 2;
  if (road?.oneWay) return (road.lanes ?? 1) < 2 ? 0 : lane % 2 ? -half / 2 : half / 2;
  return Math.max(1.8, Math.min(2.6, half * 0.42));
}

/** The pedestrians, the trains and buses you can ride, and the sedans and carts along campus roads. */
export class CampusTrafficManager {
  private readonly group = new THREE.Group();
  private readonly crowd: Crowd;
  private readonly vehicles: VehicleAgent[] = [];
  private readonly sharedGeometries: THREE.BufferGeometry[] = [];
  private readonly sharedMaterials: THREE.Material[] = [];
  readonly transit: Transit;

  /** Pass the world's colliders so people walk on decks and keep clear of walls. */
  constructor(colliders?: ColliderBox[]) {
    this.group.name = 'ucsd_campus_traffic';
    const compiled = new Map<string, CompiledRoute>();
    for (let i = 0; i < PATHS.length; i++) {
      compiled.set(PATHS[i].id, compileRoute(PATHS[i]));
    }

    this.crowd = new Crowd(compiled, colliders);
    this.group.add(this.crowd.group);
    this.transit = new Transit(colliders);
    this.group.add(this.transit.group);
    this.spawnRoadVehicles(compiled);
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.sharedGeometries.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.sharedMaterials.push(mat);
    return mat;
  }

  private spawnRoadVehicles(compiled: Map<string, CompiledRoute>): void {
    const lib = getVehicleMaterialLibrary();
    const env = lib.vehicleTextures.envMap;

    const roadSpecs: { routeId: string; returnId?: string; count: number }[] = [
      { routeId: 'gilman_drive', returnId: 'gilman_drive_eastbound', count: 4 },
      { routeId: 'north_torrey_pines_rd', returnId: 'north_torrey_pines_rd_northbound', count: 4 },
      { routeId: 'villa_la_jolla_dr', returnId: 'osm_villa_la_jolla_drive_103096490', count: 3 },
      { routeId: 'la_jolla_shores_dr', count: 3 },
      { routeId: 'voigt_drive', count: 2 },
    ];

    const sedanColors = [0xd4d8dd, 0x24344d, 0x912828, 0x2e6478, 0xc79b3c, 0x42484f];

    const wheelGeo = this.trackGeo(new THREE.CylinderGeometry(0.35, 0.35, 0.23, 16));
    wheelGeo.rotateZ(Math.PI / 2);

    const tritonNavyMat = this.trackMat(createVehiclePaintMaterial(0x182b49, env, 0.24, 0.42));
    const tritonGoldMat = this.trackMat(createVehiclePaintMaterial(0xffcd00, env, 0.26, 0.36));
    const cartMat = this.trackMat(createVehiclePaintMaterial(0xe6e2d8, env, 0.34, 0.22));
    const darkTrimMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.85, metalness: 0.18 })
    );
    const seatCushionMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2b3038, roughness: 0.82 })
    );

    // --- Shared Extruded Sedan Profile ---
    const sedanProfile = new THREE.Shape();
    sedanProfile.moveTo(-2.12, 0.30);
    sedanProfile.lineTo(2.14, 0.30);
    sedanProfile.lineTo(2.20, 0.56);
    sedanProfile.lineTo(2.05, 0.72);
    sedanProfile.lineTo(0.95, 0.84);
    sedanProfile.lineTo(0.32, 1.33);
    sedanProfile.lineTo(-0.78, 1.33);
    sedanProfile.lineTo(-1.46, 0.86);
    sedanProfile.lineTo(-2.08, 0.80);
    sedanProfile.lineTo(-2.16, 0.52);
    sedanProfile.closePath();

    const sedanBodyGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(sedanProfile, {
        depth: 1.72,
        bevelEnabled: true,
        bevelThickness: 0.065,
        bevelSize: 0.045,
        bevelSegments: 2,
      })
    );
    sedanBodyGeo.rotateY(-Math.PI / 2);
    sedanBodyGeo.translate(0.86, 0, 0);

    const archGeo = this.trackGeo(
      new THREE.TorusGeometry(0.39, 0.06, 6, 12, Math.PI)
    );
    archGeo.rotateY(Math.PI / 2);

    const buildSedan = (color: number): { group: THREE.Group; wheels: THREE.Mesh[] } => {
      const g = new THREE.Group();
      const wheels: THREE.Mesh[] = [];
      const bodyMat = this.trackMat(createVehiclePaintMaterial(color, env, 0.2, 0.5));

      const chassis = new THREE.Mesh(sedanBodyGeo, bodyMat);
      chassis.castShadow = true;
      g.add(chassis);

      // Greenhouse side glass + angled front windshield + angled rear window
      const sideGlass = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(1.78, 0.42, 1.65)),
        lib.glassWindshieldMat
      );
      sideGlass.position.set(0, 1.09, -0.25);
      g.add(sideGlass);

      const windshield = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(1.56, 0.72, 0.08)),
        lib.glassWindshieldMat
      );
      windshield.position.set(0, 1.09, 0.64);
      windshield.rotation.x = -0.88;
      g.add(windshield);

      const rearWindow = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(1.54, 0.76, 0.08)),
        lib.glassWindshieldMat
      );
      rearWindow.position.set(0, 1.10, -1.12);
      rearWindow.rotation.x = 0.94;
      g.add(rearWindow);

      // Chrome front & rear bumpers + chrome grille
      const frontBumper = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(1.82, 0.14, 0.15)),
        lib.chromeMat
      );
      frontBumper.position.set(0, 0.38, 2.2);
      g.add(frontBumper);

      const rearBumper = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(1.82, 0.14, 0.15)),
        lib.chromeMat
      );
      rearBumper.position.set(0, 0.38, -2.16);
      g.add(rearBumper);

      const grille = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.92, 0.18, 0.08)),
        lib.chromeMat
      );
      grille.position.set(0, 0.56, 2.18);
      g.add(grille);

      // Headlights & red taillights
      for (const lx of [-0.66, 0.66]) {
        const hl = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.28, 0.13, 0.08)),
          lib.headlightEmissiveMat
        );
        hl.position.set(lx, 0.58, 2.18);
        g.add(hl);

        const tl = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.32, 0.14, 0.08)),
          lib.taillightEmissiveMat
        );
        tl.position.set(lx, 0.64, -2.15);
        g.add(tl);
      }

      // License plate
      const plate = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.34, 0.14, 0.04)),
        cartMat
      );
      plate.position.set(0, 0.56, -2.16);
      g.add(plate);

      // Side mirrors
      for (const mx of [-0.94, 0.94]) {
        const mirror = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.12, 0.08, 0.1)),
          bodyMat
        );
        mirror.position.set(mx, 0.92, 0.55);
        g.add(mirror);
      }

      // Flared wheel arches + 4 alloy-rimmed wheels
      for (const zOff of [-1.34, 1.36]) {
        for (const xOff of [-0.84, 0.84]) {
          const arch = new THREE.Mesh(archGeo, darkTrimMat);
          arch.scale.set(0.92, 0.92, 1.0);
          arch.position.set(xOff * 1.04, 0.34, zOff);
          g.add(arch);

          const w = new THREE.Mesh(wheelGeo, lib.wheelMaterials);
          w.scale.set(0.88, 0.88, 0.88);
          w.position.set(xOff, 0.31, zOff);
          w.castShadow = true;
          g.add(w);
          wheels.push(w);
        }
      }

      return { group: g, wheels };
    };

    const buildCampusCart = (): { group: THREE.Group; wheels: THREE.Mesh[] } => {
      const g = new THREE.Group();
      const wheels: THREE.Mesh[] = [];

      // Lower chassis & sloped front cowl
      const floorDeck = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(1.24, 0.24, 2.38)),
        cartMat
      );
      floorDeck.position.set(0, 0.34, 0);
      floorDeck.castShadow = true;
      g.add(floorDeck);

      const frontCowl = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(1.22, 0.44, 0.65)),
        cartMat
      );
      frontCowl.position.set(0, 0.60, 0.88);
      frontCowl.rotation.x = 0.2;
      g.add(frontCowl);

      // Front bumper + glowing headlights
      const bumper = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(1.26, 0.1, 0.12)),
        darkTrimMat
      );
      bumper.position.set(0, 0.3, 1.24);
      g.add(bumper);

      for (const lx of [-0.42, 0.42]) {
        const hl = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 10)),
          lib.headlightEmissiveMat
        );
        hl.rotation.x = Math.PI / 2;
        hl.position.set(lx, 0.64, 1.22);
        g.add(hl);
      }

      // Contoured seat bench & backrest + steering wheel
      const seat = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(1.12, 0.16, 0.5)),
        seatCushionMat
      );
      seat.position.set(0, 0.64, 0.12);
      g.add(seat);

      const backrest = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(1.12, 0.38, 0.12)),
        seatCushionMat
      );
      backrest.position.set(0, 0.88, -0.14);
      backrest.rotation.x = -0.12;
      g.add(backrest);

      const steerCol = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.025, 0.03, 0.45, 8)),
        darkTrimMat
      );
      steerCol.position.set(-0.3, 0.82, 0.68);
      steerCol.rotation.x = 0.55;
      g.add(steerCol);

      const steerWheel = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.13, 0.018, 6, 14)),
        darkTrimMat
      );
      steerWheel.position.set(-0.3, 0.99, 0.56);
      steerWheel.rotation.x = -0.95;
      g.add(steerWheel);

      // Tubular roll-cage pillars + angled windshield + Triton Navy canopy
      const pillarGeo = this.trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 1.12, 8));
      for (const [px, pz, tilt] of [
        [-0.56, 0.72, -0.14],
        [0.56, 0.72, -0.14],
        [-0.56, -0.98, 0.04],
        [0.56, -0.98, 0.04],
      ] as [number, number, number][]) {
        const p = new THREE.Mesh(pillarGeo, darkTrimMat);
        p.position.set(px, 1.15, pz);
        p.rotation.x = tilt;
        g.add(p);
      }

      const windshield = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(1.08, 0.58, 0.04)),
        lib.glassWindshieldMat
      );
      windshield.position.set(0, 1.18, 0.72);
      windshield.rotation.x = -0.14;
      g.add(windshield);

      const canopy = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(1.26, 0.09, 1.98)),
        tritonNavyMat
      );
      canopy.position.set(0, 1.72, -0.12);
      canopy.castShadow = true;
      g.add(canopy);

      // Rear UCSD Gold utility cargo bed
      const bed = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(1.18, 0.32, 0.86)),
        tritonGoldMat
      );
      bed.position.set(0, 0.62, -0.74);
      g.add(bed);

      for (const zOff of [-0.78, 0.82]) {
        for (const xOff of [-0.58, 0.58]) {
          const w = new THREE.Mesh(wheelGeo, lib.wheelMaterials);
          w.scale.set(0.68, 0.68, 0.68);
          w.position.set(xOff, 0.24, zOff);
          w.castShadow = true;
          g.add(w);
          wheels.push(w);
        }
      }

      return { group: g, wheels };
    };

    let idx = 0;
    for (const spec of roadSpecs) {
      const route = compiled.get(spec.routeId);
      const road = PATHS.find((path) => path.id === spec.routeId);
      if (!route || !road) continue;
      const opposite = spec.returnId ? compiled.get(spec.returnId) : undefined;

      for (let i = 0; i < spec.count; i++) {
        idx++;
        const r = deterministicRand(idx * 29.3);
        const kind: TrafficVehicleState['kind'] =
          r > 0.78 ? 'campus_cart' : 'sedan';
        const color =
          kind === 'campus_cart' ? 0xe6e2d8 : sedanColors[idx % sedanColors.length];

        const built =
          kind === 'campus_cart' ? buildCampusCart() : buildSedan(color);

        const laneOffset = laneOffsetFor(road, i);
        // Every other vehicle starts out on the opposite side of the street.
        const back = i % 2 === 1;
        const speedMps =
          kind === 'campus_cart' ? 6.5 : 13.0 + r * 3.5;

        const agent: VehicleAgent = {
          state: {
            id: `veh_${spec.routeId}_${i}`,
            kind,
            routeIndex: 0,
            segmentT: 0,
            speedMps,
            position: { x: 0, y: 0, z: 0 },
            yaw: 0,
            color,
          },
          route: back && opposite ? opposite : route,
          returnRoute: back && opposite ? route : opposite,
          distanceAlong: ((i + 0.35) / spec.count) * (back && opposite ? opposite : route).totalLength,
          direction: back && !road.road?.oneWay ? -1 : 1,
          laneOffset,
          pauseTimer: 0,
          group: built.group,
          wheels: built.wheels,
          pace: speedMps,
          reach: kind === 'campus_cart' ? 1.3 : 2.3,
        };

        this.positionVehicle(agent);
        this.group.add(built.group);
        this.vehicles.push(agent);
      }
    }
  }

  private positionVehicle(agent: VehicleAgent): void {
    const sample = sampleRoute(agent.route, agent.distanceAlong);
    const travelDirX = sample.dirX * agent.direction;
    const travelDirZ = sample.dirZ * agent.direction;

    const rightX = -travelDirZ;
    const rightZ = travelDirX;

    const wx = sample.x + rightX * agent.laneOffset;
    const wz = sample.z + rightZ * agent.laneOffset;
    const wy = sampleElevation(wx, wz);

    const lookAhead = 3.0;
    const hAhead = sampleElevation(wx + travelDirX * lookAhead, wz + travelDirZ * lookAhead);
    const hBehind = sampleElevation(wx - travelDirX * lookAhead, wz - travelDirZ * lookAhead);
    const pitch = Math.atan2(hAhead - hBehind, lookAhead * 2);

    const yaw = Math.atan2(travelDirX, travelDirZ);

    agent.state.position.x = wx;
    agent.state.position.y = wy;
    agent.state.position.z = wz;
    agent.state.yaw = yaw;
    agent.state.routeIndex = sample.segIndex;
    agent.state.segmentT = sample.segT;

    agent.group.position.set(wx, wy, wz);
    agent.group.rotation.set(-pitch, yaw, 0, 'YXZ');
  }

  /** Pauses the active NPC and turns them to face the player during dialogue. */
  setConversingNpc(pedId: string | null): void {
    this.crowd.converse(pedId);
    bystanders.converse(pedId);
  }

  /** Drives live lip-sync mouth openness (0..1) for the actively conversing NPC. */
  setNpcSpeechOpen(pedId: string | null, openAmount: number): void {
    this.crowd.speak(pedId, openAmount);
    bystanders.find(pedId)?.speak(openAmount);
  }

  /** Pauses an NPC briefly, turns them toward the player, and plays a right-hand dap-up reaction. */
  triggerDap(pedId: string, playerPos: WorldCoord): PedestrianState | null {
    const walker = this.crowd.find(pedId);
    walker?.dap(playerPos);
    const local = bystanders.find(pedId);
    local?.dap();
    return walker?.state ?? local?.state ?? null;
  }

  /** In place of `update` while the player is indoors. The streets stand still, and people in the room know where to look. */
  rest({ x, y, z }: WorldCoord): void { Object.assign(visitor, { x, y, z }); }

  update(dt: number, playerPos?: WorldCoord): void {
    const clampedDt = Math.min(Math.max(dt, 0), 0.05);
    if (clampedDt === 0) return;

    if (playerPos) Object.assign(visitor, { x: playerPos.x, y: playerPos.y, z: playerPos.z });
    this.crowd.street = [
      ...this.vehicles.map(({ state: { position: { x, z }, yaw }, reach, pace }) => ({ x, z, yaw, reach, speed: pace, boarding: false })),
      ...this.transit.vehicles.filter(({ line }) => line.kind === 'bus').map(({ state: { position: { x, z }, yaw }, reach, speed, halted }) => ({ x, z, yaw, reach, speed, boarding: halted !== null })),
    ];
    this.crowd.update(clampedDt, playerPos);

    this.transit.update(clampedDt, playerPos, this.vehicles);
    const road = [...this.vehicles, ...this.transit.vehicles.filter(({ line }) => line.kind === 'bus')];
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v.pauseTimer > 0) {
        v.pauseTimer -= clampedDt;
        continue;
      }

      // Keep a gap to whatever is in front, such as a bus at its stop.
      const room = clearAhead(v.state, v.reach, road);
      const wanted = Math.min(v.state.speedMps, Math.sqrt(5 * Math.max(0, room - 2.5)));
      v.pace += Math.min(2.2 * clampedDt, Math.max(-6 * clampedDt, wanted - v.pace));
      v.distanceAlong += v.pace * v.direction * clampedDt;

      if (v.returnRoute && v.distanceAlong >= v.route.totalLength) {
        // One-way street: come back along the other carriageway.
        [v.route, v.returnRoute] = [v.returnRoute, v.route];
        v.distanceAlong = 0;
        v.pauseTimer = 0.4;
      } else if (v.distanceAlong >= v.route.totalLength) {
        v.distanceAlong = v.route.totalLength;
        v.direction = -1;
        v.pauseTimer = 0.4;
      } else if (v.distanceAlong <= 0) {
        v.distanceAlong = 0;
        v.direction = 1;
        v.pauseTimer = 0.4;
      }

      this.positionVehicle(v);

      for (let w = 0; w < v.wheels.length; w++) {
        v.wheels[w].rotation.x += v.pace * clampedDt * 3.1;
      }
    }
  }

  getGroup(): THREE.Group {
    return this.group;
  }

  getVehicles(): TrafficVehicleState[] {
    return [...this.vehicles.map((v) => v.state), ...this.transit.states()];
  }

  getPedestrians(): PedestrianState[] {
    return this.crowd.states();
  }

  getPedestrianById(pedId: string): PedestrianState | null {
    return this.crowd.find(pedId)?.state ?? bystanders.find(pedId)?.state ?? null;
  }

  /** Nearest walkable-range pedestrian for the contextual `[E] Talk` / `[R] Dap up` prompt. */
  findNearestPedestrian(
    pos: WorldCoord,
    maxDistanceMeters = 5.0,
    maxVerticalMeters = 3.0
  ): PedestrianState | null {
    let best: PedestrianState | null = null;
    let bestDistSq = maxDistanceMeters * maxDistanceMeters;

    for (const s of [...this.crowd.states(), ...bystanders.states()]) {
      if (Math.abs(s.position.y - pos.y) > maxVerticalMeters) continue;
      const dx = s.position.x - pos.x;
      const dz = s.position.z - pos.z;
      const distSq = dx * dx + dz * dz;
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        best = s;
      }
    }

    return best;
  }

  getTrolleyPosition(): WorldCoord | null {
    return this.transit.trolleyPosition();
  }

  dispose(): void {
    this.crowd.dispose();
    for (const geo of this.sharedGeometries) {
      geo.dispose();
    }
    for (const mat of this.sharedMaterials) {
      mat.dispose();
    }
    this.transit.dispose();
  }
}
