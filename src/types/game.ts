import type { DistrictId, DoorPortalWorld, WorldCoord } from './world';

export type LocomotionMode = 'foot' | 'skateboard' | 'scooter' | 'jetpack';

export interface QuestMarker {
  at: WorldCoord;
  /** `giver` is someone with a side quest to offer, and `guard` someone to keep away from. */
  kind: 'main' | 'side' | 'giver' | 'guard';
  label: string;
  /** Which way a guard is looking. */
  yaw?: number;
  /** Metres, for a search area rather than a point. */
  radius?: number;
}

/** What the story is asking for, as the HUD, the map and passers-by see it. */
export interface ObjectiveView {
  title: string;
  /** The nearest named building, for asking directions. */
  near: string;
  /** The current target comes first. */
  markers: readonly QuestMarker[];
}

export interface StudentState {
  position: WorldCoord;
  velocity: WorldCoord;
  yaw: number;
  grounded: boolean;
  sprinting: boolean;
  mode: LocomotionMode;
  tritonCash: number;     // $ Triton Cash
  gpa: number;            // 0.00 .. 4.00
  stressStars: number;    // 0..5 academic/parking enforcement stars
  timeOfDayHours: number; // 0..24
  currentDistrict: DistrictId;
  currentDistrictLabel: string;
  nearbyPortal: DoorPortalWorld | null;
  activeObjectiveIndex: number;
  completedObjectives: string[];
  discoveredLandmarks: string[];
  distanceTraveledMeters: number;
}

export interface TrafficVehicleState {
  id: string;
  kind: 'campus_shuttle' | 'blue_line_trolley' | 'sedan' | 'campus_cart';
  routeIndex: number;
  segmentT: number;
  speedMps: number;
  position: WorldCoord;
  yaw: number;
  color: number;
}

/** What someone at the gliderport or on the beach is there for. */
export type LocalKind =
  | 'pilot' | 'hang_pilot' | 'landed_pilot' | 'student_pilot' | 'instructor' | 'cafe' | 'spectator'
  | 'hiker' | 'sunbather' | 'tide_walker' | 'surfer' | 'student' | CampusKind;

/** People busy with something on campus (src/world/campusLife and the arena). What they say is in `campusTalk.ts`. */
export type CampusKind =
  | 'soccer_player' | 'baseball_player' | 'softball_player' | 'tennis_player' | 'volleyball_player' | 'hooper' | 'disc_player' | 'umpire'
  | 'onlooker' | 'yogi' | 'slackliner' | 'picnicker' | 'tabler' | 'tour_guide' | 'visitor' | 'dog_walker' | 'photographer' | 'studying' | 'queuing'
  | 'fan' | 'usc_fan' | 'arena_staff' | 'arena_player' | 'cheerleader';

export interface PedestrianState {
  id: string;
  role: 'student' | 'professor' | 'skater' | 'runner' | 'cyclist' | 'parking_officer' | 'local';
  /** Set with the role `local`. `serial` counts people of the same kind, so neighbours say different things. */
  local?: { kind: LocalKind; name: string; serial: number; older: boolean };
  /** Height of the eyes above the feet, for someone sitting. */
  eyes?: number;
  position: WorldCoord;
  yaw: number;
  speedMps: number;
  waypointIndex: number;
  shirtColor: number;
  backpackColor: number;
}
