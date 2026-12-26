import approachRecipe from './buildingPipeline/geiselApproach.json';
import { validateRecipe } from './buildingPipeline/recipe';

export const GEISEL_CENTER = { lat: 32.8811383, lon: -117.2375802 };
export const GEISEL_EAST_BRIDGE_Y = 6.65;
export const GEISEL_EAST_BRIDGE = { minX: 45, maxX: 60, minZ: 12.1, maxZ: 17.9 };
export const GEISEL_WEST_BRIDGE = { minX: -50.5, maxX: -34.5, minZ: 0.3, maxZ: 5.7, y: 6.55 };
export const GEISEL_APPROACH_RECIPE = validateRecipe(approachRecipe, { width: 64.8, depth: 110, height: 8 });

// Upper walks traced from the annotated aerial and the campus footway survey.
// Their last points are the heads of the two long Library Walk stairs.
export const GEISEL_GARDEN_WALKS = {
  west: [[-14.7, 42.8], [-12.8, 45.1], [-8.3, 47.2], [-6.2, 50.4],
    [-3.7, 54.8], [-2, 59], [-1.2, 64.6], [-1.45, 68.5], [-1.9, 72]],
  east: [[30.5, 41.7], [27.7, 44.5], [24.1, 46.4], [20.3, 50.9],
    [17.9, 54.9], [16.5, 60.6], [16.1, 65], [16.6, 68.6], [17.8, 72]],
} as const;

export const GEISEL_LIBRARY_WALK_STAIRS = {
  west: { top: [-1.9, 72], foot: [-4.8, 83], lowY: 2.59, highY: 6.46 },
  east: { top: [17.8, 72], foot: [18.8, 83], lowY: 2.63, highY: 6.48 },
} as const;

export const GEISEL_ENTRANCE_COURT_EDGES = {
  west: [[-10.5, 42.3], [-7.2, 47.2], [-4.7, 49.6], [-2.45, 54.6],
    [-0.55, 58.95], [0.5, 64.4], [0.6, 68.4]],
  east: [[27.5, 42], [23, 46.7], [18.2, 51.4], [15.6, 55.6],
    [14.8, 61.2], [14.35, 65], [14.9, 69]],
} as const;

export const GEISEL_FORUM_Y = 5.4;

// Theodor Seuss Geisel Memorial on the forum terrace at the library's southwest corner.
// Sources and fit notes: map-agents/areas/geisel_site/README.md.
export const SEUSS_MEMORIAL = { x: -29, z: 21.3, yaw: 1.95 } as const;

// Solid board-formed concrete parapets (photos: forum edge behind the Seuss memorial and the
// light courts) on every edge of the 5.4 m forum deck that drops 0.75 m or more. The runs follow
// the union outline of the recipe deck slabs (forum-deck-ew/ns/step, court-edge slabs, aprons),
// sampled against the 1 m DEM and the published colliders; openings are left where stairs, the
// bridge landings and the entrance banks meet the deck. Each entry is [ax, az, bx, bz, outX, outZ]:
// the deck edge and the outward direction. The wall's outer face is flush with the edge.
export const GEISEL_FORUM_PARAPETS: ReadonlyArray<readonly [number, number, number, number, number, number]> = [
  // North side of the forum and the two northern light courts.
  [-34, -31.5, -18, -31.5, 0, -1],
  [-18, -31.5, -18, -8.88, 1, 0],
  [-18, -8.88, -12.91, -8.88, 0, -1],
  [-12.91, -8.88, -12.91, -17.03, -1, 0],
  [-12.91, -17.03, -4.76, -17.03, 0, -1],
  [-4.76, -17.03, -4.76, -24.59, -1, 0],
  [-4.76, -24.59, 17.81, -24.59, 0, -1],
  [17.81, -24.59, 17.81, -17.03, 1, 0],
  [17.81, -17.03, 22.5, -17.03, 0, -1],
  [22.5, -17.03, 22.5, -22.5, -1, 0],
  [22.5, -22.5, 43.5, -22.5, 0, -1],
  // West edge (open under the bridge landing at z 0.3-5.7 and at the memorial terrace).
  [-34, -31.5, -34, 0.3, -1, 0],
  [-34, 5.7, -34, 13.1, -1, 0],
  [-34, 19.25, -34, 29.5, -1, 0],
  [-34, 29.5, -19.25, 29.5, 0, 1],
  [-19.25, 29.5, -19.25, 36, -1, 0],
  [-19.25, 36, -17.2, 36, 0, 1],
  // East edge (open at the bridge landing, z 12.1 to 17.9) and the south-east crossing. The runs meet
  // the causeway retaining walls (GEISEL_COURT_ABUTMENTS).
  [43.5, -22.5, 43.5, 12.1, 1, 0],
  [43.5, 17.9, 43.5, 30.5, 1, 0],
  [43.5, 30.5, 32.25, 30.5, 0, 1],
  [32.25, 30.5, 32.25, 32.5, 1, 0],
  [32.25, 32.5, 33, 32.5, 0, -1],
  [33, 32.5, 33, 36.05, 1, 0],
  // Rim of the west light court beside the memorial terrace.
  [-18, 13.69, -12.91, 13.69, 0, 1],
  [-12.91, 13.69, -12.91, 20, -1, 0],
  [-12.91, 20, -18, 20, 0, -1],
  [-18, 20, -18, 13.69, 1, 0],
  // Light wells either side of the entrance pavilion; their south sides stand on the bank walls.
  [-7.75, 21.85, -4.76, 21.85, 0, 1],
  [-7.75, 21.85, -7.75, 29.41, 1, 0],
  [-4.76, 21.85, -4.76, 29.41, -1, 0],
  [-7.75, 29.41, -4.76, 29.41, 0, -1],
  [17.81, 21.85, 20.75, 21.85, 0, 1],
  [17.81, 21.85, 17.81, 29.41, 1, 0],
  [20.75, 21.85, 20.75, 29.41, -1, 0],
  [17.81, 29.41, 20.75, 29.41, 0, -1],
  // Forum edge over the entrance passage.
  [0.45, 29.41, 10.95, 29.41, 0, 1],
];

// Board-formed concrete abutments where the outer light courts meet the two forum bridges. The 1 m
// DEM shows the west court open beneath its bridge, with the berm ending in a bay at x = -45.8, and
// an earth causeway under the east bridge. The court walls previously stopped short of both bridges,
// leaving the berm to slump into the court beside each deck. Each run is [ax, az, bx, bz, bottom,
// top, thickness], with the wall centred on the line from a to b.
export const GEISEL_COURT_ABUTMENTS: ReadonlyArray<readonly [number, number, number, number, number, number, number]> = [
  // West bridge: wing walls continue the court walls to the deck edges; the abutment under the deck.
  [-43, -5, -45.8, 0.3, -4.4, 7.55, 0.7],
  [-45.8, 0.3, -45.8, 5.7, -4.4, 5.72, 0.7],
  [-45.8, 5.7, -40, 11, -4.4, 7.55, 0.7],
  // East bridge: wing walls close the court corners, and retaining walls face both sides of the
  // causeway from the forum retaining wall to the court wall line.
  [58, 9, 58, 12.1, -4.4, 7.65, 0.7],
  [58.16, 17.9, 58, 20, -4.4, 7.65, 0.7],
  [43.2, 11.9, 57.65, 11.9, -4.4, 6.65, 0.4],
  [43.2, 18.1, 57.65, 18.1, -4.4, 6.65, 0.4],
  // Sunken entrance court: closes the gap between the east planter wall and the head of the glass.
  [26.3, 42.15, 27.75, 42.15, 0, 6.5, 0.28],
];

// Ivy-clad retaining walls with parapets where a landscaped bank meets a sharp drop: the berm at the
// open north end of the west light court (the 1987 site plan draws a planted wall flaring north-west
// from the court corner along the canyon edge) and the east court rim above the canyon stair and rim
// walk. Points are [x, z]; the face is on the low side and the top is at the given grade.
export const GEISEL_BERM_WALLS: ReadonlyArray<{ top: number; points: ReadonlyArray<readonly [number, number]> }> = [
  { top: 6.45, points: [[-46.65, -40.35], [-55.25, -41], [-56.05, -46], [-56.55, -48.6], [-57.95, -52], [-57.75, -56]] },
  { top: 6.52, points: [[59.75, -19.45], [61.15, -19.45], [61.15, -6.6]] },
  // South end of the west garden, where the entrance court opens onto Library Walk beside the stair head.
  { top: 6.5, points: [[0.6, 68.55], [-0.55, 72.2]] },
];

// Garden-level rims beside the west light court that are not covered by court parapets.
// Points are [x, z, walk y]; each polyline carries a steel guardrail.
export const GEISEL_DROP_RAILS: ReadonlyArray<ReadonlyArray<readonly [number, number, number]>> = [
  [[-15.1, 44.5, 6.58], [-18.6, 46.9, 6.4], [-35.9, 44.7, 6.4], [-43.9, 31.6, 6.45], [-41.8, 11.7, 6.44], [-43.8, 10.8, 5.79]],
  [[-42.9, 41.5, 6.02], [-39.6, 45.9, 6.07]],
  // The octagonal garden landings at the heads of the two south court crossings overhang the court
  // and the entrance-bank beds. The crossing rails turn and follow the landing edges until they meet
  // the court parapet or the entrance-court rail.
  [[-16.98, 40.66, 6.58], [-18.56, 41.72, 6.58], [-18.56, 43.56, 6.58]],
  [[-12.42, 40.66, 6.58], [-10.86, 41.72, 6.58], [-10.5, 42.3, 6.61]],
  [[28.22, 39.56, 6.58], [26.65, 40.62, 6.58], [26.65, 42, 6.58], [27.5, 42, 6.61]],
  [[32.78, 39.56, 6.58], [34.35, 40.62, 6.58], [34.35, 42.78, 6.58], [32.19, 44.23, 6.58]],
];
