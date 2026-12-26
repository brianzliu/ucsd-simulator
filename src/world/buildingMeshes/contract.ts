import type { BuildingSpec, ColliderBox } from '../../types/world';

export interface SurveyMeshAsset {
  id: string;
  file: string;
  lat: number;
  lon: number;
  rotationDeg: number;
  height: number;
  colliders: ColliderBox[];
}

export function matchesSurveyMeshSite(asset: SurveyMeshAsset, site: BuildingSpec): boolean {
  return asset.id === site.id && asset.lat === site.coord.lat && asset.lon === site.coord.lon &&
    asset.rotationDeg === site.rotationDeg && asset.height === site.height;
}

export function parseSurveyMeshIndex(value: unknown): SurveyMeshAsset[] {
  if (!value || typeof value !== 'object' || !('version' in value) || value.version !== 1 ||
      !('buildings' in value) || !Array.isArray(value.buildings)) {
    throw new Error('Invalid surveyed building mesh index.');
  }
  const ids = new Set<string>();
  return value.buildings.map((asset: SurveyMeshAsset) => {
    if (!asset || typeof asset.id !== 'string' || !/^[a-z0-9_-]+$/.test(asset.id) ||
        ids.has(asset.id) || typeof asset.file !== 'string' ||
        !asset.file.startsWith(asset.id + '-') || !/^[a-z0-9_-]+-[a-f0-9]{16}\.glb$/.test(asset.file) ||
        ![asset.lat, asset.lon, asset.rotationDeg, asset.height].every(Number.isFinite) ||
        asset.height <= 0 || !Array.isArray(asset.colliders) || !asset.colliders.length) {
      throw new Error('Invalid surveyed building mesh entry.');
    }
    const colliderIds = new Set<string>();
    for (const box of asset.colliders) {
      if (!box || typeof box.id !== 'string' || !box.id.startsWith(asset.id + '_mesh_') ||
          colliderIds.has(box.id) || ![box.cx, box.cy, box.cz, box.rotY, box.halfW, box.halfH, box.halfD].every(Number.isFinite) ||
          Math.min(box.halfW, box.halfH, box.halfD) <= 0 || typeof box.walkableTop !== 'boolean' ||
          box.rampSlopeZ !== undefined) {
        throw new Error(`Invalid collider in surveyed building ${asset.id}.`);
      }
      colliderIds.add(box.id);
    }
    ids.add(asset.id);
    return asset;
  });
}
