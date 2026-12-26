import catalogJson from './catalog.json';
import recipeJson from './recipes.json';
import type { BuildingSpec } from '../../types/world';
import type { SurveyMeshAsset } from '../buildingMeshes/contract';
import type { LibraryWalkDetail } from '../libraryWalk';

type Vec3 = [number, number, number];
export type PartKind = 'box' | 'column' | 'gallery' | 'stairs' | 'octagon' | 'ramp' | 'triton-fountain' | 'led-wrap';
export type Collision = 'none' | 'solid' | 'walkable';
export const partKinds: readonly PartKind[] = ['box', 'column', 'gallery', 'stairs', 'octagon', 'ramp', 'triton-fountain', 'led-wrap'];
export const collisions: readonly Collision[] = ['none', 'solid', 'walkable'];
export const galleryRailEdges = ['front', 'start', 'end'] as const;
type RailEdge = typeof galleryRailEdges[number];

export interface AssetCatalog {
  parts: Record<string, { kind: PartKind; material: string; collision: Collision; description: string }>;
  materials: Record<string, { color: string; texture?: string; image?: string; description: string }>;
}
export const catalog = catalogJson as AssetCatalog;
export interface BuildingPart {
  id: string;
  asset: string;
  position?: Vec3;
  from?: Vec3;
  to?: Vec3;
  size: Vec3;
  yaw?: number;
  pitch?: number;
  roll?: number;
  material?: string;
  rails?: RailEdge[];
  frontOpenings?: [number, number][];
  supports?: boolean;
  estimated?: boolean;
}
export interface RecipeTerrainPadSpec {
  id: string;
  cx: number;
  cz: number;
  coreRx: number;
  coreRz: number;
  elevation: number;
  strength: number;
}
export interface BuildingRecipe {
  version: 1;
  shell: 'existing' | 'recipe';
  yOrigin: 'ground' | 'world';
  roofHeights?: number[];
  /** Foundation pads in site-local metres that flatten or raise the terrain under this building. */
  pads?: RecipeTerrainPadSpec[];
  parts: BuildingPart[];
}
export interface SiteBounds { width: number; depth: number; height: number; footprint?: BuildingSpec['footprint'] }
export interface ReviewView { id: string; position: readonly number[]; target: readonly number[]; fov: number; aerialSpan?: number }
export interface BuildingDraft {
  site: BuildingSpec;
  recipe?: BuildingRecipe;
  view: ReviewView;
  libraryWalk?: LibraryWalkDetail;
  surveyMesh?: SurveyMeshAsset;
  buildingEngine?: 'legacy';
  neutralReview?: boolean;
}
export const recipeRegistry = recipeJson as unknown as Record<string, { recipe: BuildingRecipe; site?: BuildingSpec }>;
export const generatedBuildingSpecs = Object.values(recipeRegistry).flatMap(({ site }) => site ? [site] : []);

export const assetId = /^[a-z0-9][a-z0-9_-]{0,63}$/;

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function vector(value: unknown): value is Vec3 {
  return Array.isArray(value) && value.length === 3 && value.every((n) => typeof n === 'number' && Number.isFinite(n));
}
function catalogHas(entries: Record<string, unknown>, key: unknown): key is string {
  return typeof key === 'string' && Object.hasOwn(entries, key);
}
function acceptsKeys(value: Record<string, unknown>, keys: string[], label: string) {
  const extra = Object.keys(value).find((key) => !keys.includes(key));
  if (extra) throw new Error(`${label} contains an unsupported field "${extra}".`);
}

export function validateRecipe(value: unknown, site: SiteBounds, assets = catalog): BuildingRecipe {
  if (!object(value) || value.version !== 1 || (value.shell !== 'existing' && value.shell !== 'recipe') ||
      (value.yOrigin !== 'ground' && value.yOrigin !== 'world') || !Array.isArray(value.parts) || value.parts.length > 2000) {
    throw new Error('Invalid building recipe header or part count.');
  }
  acceptsKeys(value, ['version', 'shell', 'yOrigin', 'parts', 'roofHeights', 'pads'], 'Recipe');
  if (value.roofHeights !== undefined &&
      (value.shell !== 'existing' || !site.footprint || !Array.isArray(value.roofHeights) ||
      value.roofHeights.length !== site.footprint.length ||
      value.roofHeights.some((y) => !Number.isFinite(y) || y < 3 || y > site.height + 4))) {
    throw new Error('Roof heights must provide one ground-relative elevation per survey footprint vertex.');
  }
  if (value.pads !== undefined) {
    if (!Array.isArray(value.pads) || value.pads.length > 8) throw new Error('Pads must be an array of at most 8 entries.');
    for (const [i, pad] of value.pads.entries()) {
      if (!object(pad)) throw new Error(`Pad ${i} must be an object.`);
      acceptsKeys(pad, ['id', 'cx', 'cz', 'coreRx', 'coreRz', 'elevation', 'strength'], `Pad ${i}`);
      const raw = pad as Record<string, unknown>;
      const numbers = ['cx', 'cz', 'coreRx', 'coreRz', 'elevation', 'strength'].map((key) => raw[key]);
      if (numbers.some((n) => typeof n !== 'number' || !Number.isFinite(n)) ||
          (raw.id !== undefined && typeof raw.id !== 'string')) {
        throw new Error(`Pad ${i} needs finite cx, cz, coreRx, coreRz, elevation and strength.`);
      }
      const coreRx = raw.coreRx as number;
      const coreRz = raw.coreRz as number;
      const strength = raw.strength as number;
      const elevation = raw.elevation as number;
      if (coreRx < 1 || coreRx > 120 || coreRz < 1 || coreRz > 120) throw new Error(`Pad ${i} core extents must be 1-120 m.`);
      if (strength < 0 || strength > 1) throw new Error(`Pad ${i} strength must be 0-1.`);
      if (elevation < -30 || elevation > site.height + 40) throw new Error(`Pad ${i} elevation is outside the site envelope.`);
    }
  }
  const ids = new Set<string>();
  for (const [i, part] of value.parts.entries()) {
    const hasEndpoints = object(part) && (part.from !== undefined || part.to !== undefined);
    const hasPos = object(part) && vector(part.position);
    if (!object(part) || typeof part.id !== 'string' || !assetId.test(part.id) || ids.has(part.id) ||
        !catalogHas(assets.parts, part.asset) || (!hasPos && !hasEndpoints) || !vector(part.size) ||
        part.size.some((n) => n <= 0 || n > 260)) {
      throw new Error(`Invalid or duplicate part at index ${i}. Check its ID, asset and meter dimensions.`);
    }
    const label = `Part "${part.id}"`;
    const size = part.size;
    acceptsKeys(part, ['id', 'asset', 'position', 'from', 'to', 'size', 'yaw', 'pitch', 'roll', 'material', 'rails', 'frontOpenings', 'supports', 'estimated'], label);
    ids.add(part.id);
    if (hasEndpoints) {
      if (!vector(part.from) || !vector(part.to)) {
        throw new Error(`${label} must provide valid [x, y, z] vectors for both "from" and "to".`);
      }
      const kindForEnd = assets.parts[part.asset].kind;
      if (kindForEnd !== 'box' && kindForEnd !== 'column') {
        throw new Error(`${label} only supports from/to endpoints on box or column parts.`);
      }
      const spanLen = Math.hypot(part.to[0] - part.from[0], part.to[1] - part.from[1], part.to[2] - part.from[2]);
      if (spanLen < 0.05 || spanLen > 260) {
        throw new Error(`${label} has an invalid from/to span length (${spanLen.toFixed(2)}m).`);
      }
      if (!hasPos) {
        part.position = [...part.from];
      }
    }
    if (!vector(part.position)) {
      throw new Error(`${label} has an invalid position vector.`);
    }
    for (const [angName, angVal] of [['yaw', part.yaw], ['pitch', part.pitch], ['roll', part.roll]] as const) {
      if (angVal !== undefined && (typeof angVal !== 'number' || !Number.isFinite(angVal) || Math.abs(angVal) > 360)) {
        throw new Error(`${label} has an invalid ${angName}.`);
      }
    }
    if (part.material !== undefined && !catalogHas(assets.materials, part.material)) {
      throw new Error(`${label} has an unregistered material.`);
    }
    const kind = assets.parts[part.asset].kind;
    if ((part.rails !== undefined && (kind !== 'gallery' || !Array.isArray(part.rails) ||
        part.rails.some((edge) => !galleryRailEdges.includes(edge)))) ||
        (part.frontOpenings !== undefined && (kind !== 'gallery' || !Array.isArray(part.frontOpenings) ||
          part.frontOpenings.length > 8 || part.frontOpenings.some((range) => !Array.isArray(range) ||
            range.length !== 2 || range.some((n) => typeof n !== 'number' || !Number.isFinite(n) ||
              Math.abs(n) > size[0] / 2) || range[0] >= range[1]))) ||
        (part.supports !== undefined && (kind !== 'gallery' || typeof part.supports !== 'boolean')) ||
        (part.estimated !== undefined && typeof part.estimated !== 'boolean')) {
      throw new Error(`${label} has invalid gallery or evidence options.`);
    }
    if (kind === 'stairs' && (part.size[1] > 12 || part.size[2] < Math.ceil(part.size[1] / 0.18) * 0.22)) {
      throw new Error(`${label} needs a longer run for walkable treads.`);
    }
    if (kind === 'ramp' && (part.size[1] > 14 || part.size[2] < part.size[1] * 0.8)) {
      throw new Error(`${label} needs a longer horizontal run for a walkable ramp.`);
    }
    if (vector(part.from) && vector(part.to)) {
      const pad = Math.max(part.size[0], part.size[2]) * 0.65;
      const maxH = value.yOrigin === 'world' ? 230 : site.height + 24;
      for (const ep of [part.from, part.to]) {
        if (Math.abs(ep[0]) + pad > site.width / 2 + 30 ||
            Math.abs(ep[2]) + pad > site.depth / 2 + 30 ||
            Math.abs(ep[1]) > maxH) {
          throw new Error(`${label} endpoint extends outside the site envelope.`);
        }
      }
    } else {
      const angle = (Number(part.yaw ?? 0) * Math.PI) / 180;
      const isTilted = (part.pitch ?? 0) !== 0 || (part.roll ?? 0) !== 0;
      const spanExt = isTilted ? Math.max(part.size[0], part.size[1], part.size[2]) * 0.55 : 0;
      const halfX = Math.max(spanExt, (Math.abs(Math.cos(angle)) * part.size[0] + Math.abs(Math.sin(angle)) * part.size[2]) / 2);
      const halfZ = Math.max(spanExt, (Math.abs(Math.sin(angle)) * part.size[0] + Math.abs(Math.cos(angle)) * part.size[2]) / 2);
      if (Math.abs(part.position[0]) + halfX > site.width / 2 + 30 ||
          Math.abs(part.position[2]) + halfZ > site.depth / 2 + 30 ||
          Math.abs(part.position[1]) + part.size[1] > (value.yOrigin === 'world' ? 230 : site.height + 24)) {
        throw new Error(`${label} extends outside the site envelope.`);
      }
    }
  }
  if (value.shell === 'recipe' && !value.parts.some((p) => assets.parts[p.asset].collision === 'solid')) {
    throw new Error('A replacement shell needs at least one solid part.');
  }
  return value as unknown as BuildingRecipe;
}
