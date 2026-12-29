export interface GeoCoord {
  lat: number;
  lon: number;
}

export interface WorldCoord {
  x: number; // Meters East of Geisel Library origin
  y: number; // Meters above Geisel ground plaza (Geisel base = 0m, ASL = 100m + y)
  z: number; // Meters South of Geisel Library origin (-Z = North)
}

export type DistrictId =
  | 'central'
  | 'revelle'
  | 'muir'
  | 'marshall'
  | 'warren'
  | 'erc'
  | 'sixth'
  | 'seventh'
  | 'eighth'
  | 'pepper_canyon'
  | 'sio'
  | 'east_campus';

export type ArchitecturalStyle =
  | 'brutalist'
  | 'stucco_modern'
  | 'glass_tech'
  | 'coastal_wood'
  | 'athletic_metal'
  | 'residential_tower'
  | 'midcentury_modern';

export type LandmarkKind =
  | 'geisel'
  | 'rimac'
  | 'jacobs_fallen_star'
  | 'sun_god'
  | 'bear'
  | 'epstein_amphitheater'
  | 'scripps_pier'
  | 'trolley_station'
  | 'york_arcade'
  | 'galbraith'
  | 'snake_path';

export interface DoorPortalSpec {
  id: string;
  buildingId: string;
  label: string;
  /** Offset in building-local meters from building center at ground elevation */
  localOffset: [number, number, number];
  /** World height of the floor outside the door, where that is not the ground: a porch, a deck or a bridge. Replaces the middle offset. */
  floorY?: number;
  /** Facing angle in radians (local) */
  facingYawRad: number;
  /** Future interior scene identifier (used by InteriorLoader in future milestones) */
  interiorSceneId: string;
  spawnPointId: string;
  status: 'coming_soon' | 'ready';
  /** What [F] does here, when it is not going through a door. */
  action?: string;
}

export interface DoorPortalWorld {
  spec: DoorPortalSpec;
  buildingName: string;
  worldPos: WorldCoord;
  worldYawRad: number;
}

export interface BuildingSpec {
  id: string;
  name: string;
  shortName: string;
  district: DistrictId;
  coord: GeoCoord;
  width: number;  // meters (local X)
  depth: number;  // meters (local Z)
  height: number; // meters (Y)
  rotationDeg: number;
  stories: number;
  style: ArchitecturalStyle;
  primaryColor: number;
  accentColor: number;
  glassColor?: number;
  landmarkKind?: LandmarkKind;
  /** Highlight a polygon-modeled landmark on the campus maps. */
  mapLandmark?: boolean;
  /** Optional real-world polygon footprint (outer ring in WGS84) */
  footprint?: GeoCoord[];
  /** Other disconnected above-ground parts of this building. */
  additionalFootprints?: GeoCoord[][];
  /** Upper mass starting at the roof of the ground volume. Height is relative to that roof. */
  upperVolume?: { footprint: GeoCoord[]; height: number; stories: number };
  /** Use the mapped roof shape without adding a generic mechanical enclosure. */
  omitGenericRoofEquipment?: boolean;
  /** Approximate spacing for individual window bays, in meters. */
  windowBayWidth?: number;
  /** Original texture authored from photographs of the exterior material. */
  facadeTexture?: 'priceWestStone' | 'priceEastStucco' | 'catalystPanels';
  /** Full-height glazing on façade edges near these offsets from the building origin. */
  curtainWallZones?: { x: number; z: number; radius: number }[];
  /** Optional source OpenStreetMap ID (e.g. 'way/31815979') */
  osmId?: string;
  /** Source of building elevation height */
  heightSource?: 'ucsd_lidar' | 'usgs_lidar' | 'osm' | 'estimated';
  /** Optional NAIP satellite-derived roof tint & photovoltaic solar array flag */
  roofColor?: number;
  roofKind?: 'solar' | 'terracotta' | 'membrane' | 'gravel';
  hasSolarArray?: boolean;
  doorPortals: DoorPortalSpec[];
  description: string;
}

export type PathSurface =
  | 'asphalt'
  | 'asphalt_walk'
  | 'red_paver'
  | 'cobble'
  | 'gravel'
  | 'earth'
  | 'ridge_paver'
  | 'concrete'
  | 'snake_slate'
  | 'trolley_track'
  | 'boardwalk';

export interface PathSpec {
  id: string;
  name: string;
  surface: PathSurface;
  widthMeters: number;
  points: GeoCoord[];
  isElevatedTrack?: boolean;
  stairs?: boolean;
  stepCount?: number;
  crossing?: 'marked' | 'unmarked';
  /** A route across paving that another module draws: people follow it, but it has no ribbon of its own. */
  onPaving?: boolean;
  /** A lane for scooters, boards and bicycles. Walkers keep off it. */
  wheels?: boolean;
  /** Set on every vehicle road (see roadAlignments.json). Its points are already smoothed. */
  road?: RoadSpec;
}

export interface RoadSpec {
  class: string;
  lanes?: number;
  /** Width in metres of a two-way cycle track along the left side of the points. The lanes for cars share the rest. */
  cycleTrack?: number;
  /** Width in metres of the bicycle lane along each kerb, on streets where scooterLanes/roadLanes.ts paints both lanes. */
  bikeLanes?: number;
  /** The middle of the street is a single broken line up to here, in metres along the points. */
  brokenCentreTo?: number;
  /** Traffic runs along the points only: one side of a divided street, or a ramp. */
  oneWay?: boolean;
  /** Concrete pavement instead of asphalt. */
  concrete?: boolean;
  /** Bridge spans as [start, end] stations in metres along the points. */
  bridges?: Array<[number, number]>;
}

export interface DistrictZone {
  id: DistrictId;
  name: string;
  subtitle: string;
  center: GeoCoord;
  radiusMeters: number;
  accentHex: string;
}

export interface StuartArtworkSpec {
  id: string;
  title: string;
  artist: string;
  year: number;
  coord: GeoCoord;
  elevationOffset?: number;
  /** Metres from which it counts as found, 26 if left out. */
  radiusMeters?: number;
  /** `elsewhere`: a building or a district draws it, and this entry only puts it on the map and lets people find it. */
  kind: 'sun_god' | 'fallen_star' | 'bear' | 'snake_path' | 'lead_trees' | 'violet_v' | 'elsewhere';
  description: string;
}

export interface GroveSpec {
  id: string;
  center: GeoCoord;
  radiusMeters: number;
  count: number;
  kind: 'eucalyptus' | 'torrey_pine' | 'palm';
}

export interface ColliderBox {
  id: string;
  cx: number;
  cy: number;
  cz: number;
  halfW: number;
  halfH: number;
  halfD: number;
  rotY: number;
  walkableTop: boolean;
  /** Optional ramp slope along local Z (+Z goes up if > 0, down if < 0) */
  rampSlopeZ?: number;
  tag?: string;
  /** Provenance, e.g. `marshallStairs.json#rw_goody_stair/rw_goody_stair_tread_0_3` (see src/world/provenance.ts). */
  source?: string;
}
