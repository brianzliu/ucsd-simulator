import type * as THREE from 'three';
import type { ColliderBox } from '../types/world';

/**
 * Source tags ("provenance") say where a mesh or collider came from, so tools can map a pixel or a
 * lint issue back to the file to edit. Formats in use:
 *   `building-meshes:<building id>#<glTF node name>`   surveyed GLB (public/building-meshes)
 *   `buildingPipeline/recipes.json#<building id>/<part id>`   parametric recipe part
 *   `osmPaths#<path id>` / `campusData.PATHS#<path id>`   path ribbons, crossings, stairs
 *   `marshallStairs.json#<flight id>/<collider id>`, `foliage:<species>`, `terrain`, `building:<id>`, `module:<name>`
 * Meshes carry it in `object.userData.source`; an InstancedMesh may also carry
 * `userData.instanceSources: string[]` (one suffix per instance, appended as `/<suffix>`).
 * Colliders carry it in `ColliderBox.source`.
 */

/** Tag `root` and every descendant that is not already tagged. Finer tags set earlier win. */
export function tagSource<T extends THREE.Object3D>(root: T, source: string): T {
  root.traverse((object) => {
    if (object.userData.source === undefined) object.userData.source = source;
  });
  return root;
}

/** Tag colliders (from index `from`) that have no source yet. */
export function tagColliders(colliders: ColliderBox[], source: string, from = 0): ColliderBox[] {
  for (let i = from; i < colliders.length; i++) {
    if (colliders[i].source === undefined) colliders[i].source = source;
  }
  return colliders;
}

/** Source of an object, inherited from the nearest tagged ancestor; resolves InstancedMesh instances. */
export function sourceOf(object: THREE.Object3D | null, instanceId?: number): string | undefined {
  for (let current = object; current; current = current.parent) {
    const source = current.userData.source as string | undefined;
    if (source === undefined) continue;
    const perInstance = current === object && instanceId !== undefined
      ? (current.userData.instanceSources as string[] | undefined)?.[instanceId] : undefined;
    return perInstance ? `${source}/${perInstance}` : source;
  }
  return undefined;
}

/** File to open for a source tag. For a legacy survey node, use its containing GLB. */
export function sourceFileOf(source: string, object: THREE.Object3D | null): string | undefined {
  const [reference] = source.split('#');
  if (reference.startsWith('src/') || reference.startsWith('public/')) return reference;
  if (reference.startsWith('building-meshes:')) {
    for (let current = object; current; current = current.parent) {
      if (typeof current.userData.sourceFile === 'string') return current.userData.sourceFile;
    }
    return 'public/building-meshes/index.json';
  }
  if (reference === 'campusData.PATHS' || reference.startsWith('building:')) return 'src/world/campusData.ts';
  if (reference === 'osmPaths') return 'src/world/osmPaths.ts';
  if (reference === 'terrain') return 'src/world/terrain.ts';
  if (reference.startsWith('foliage')) return 'src/world/foliage.ts';
  if (reference.startsWith('props:')) return 'src/world/props.ts';
  if (reference.startsWith('stuart:')) return 'src/world/landmarks.ts';
  if (reference === 'module:paths' || reference === 'module:portalBeacons') return 'src/world/buildings.ts';
  if (reference.startsWith('module:')) return `src/world/${reference.slice('module:'.length)}.ts`;
  const json = reference.match(/^(.*?\.json)(?:\/|$)/)?.[1];
  if (json) return `src/world/${json}`;
  return undefined;
}

/**
 * Tags everything added to `group` and `colliders` since the previous call. Use it inside a build
 * loop with early `continue`s: call `span.tag(previousSource)` at the top of each iteration and once
 * after the loop.
 */
export function provenanceSpan(group: THREE.Object3D, colliders: ColliderBox[]) {
  let child = group.children.length;
  let collider = colliders.length;
  return {
    tag(source: string | undefined): void {
      if (source !== undefined) {
        for (let i = child; i < group.children.length; i++) tagSource(group.children[i], source);
        tagColliders(colliders, source, collider);
      }
      child = group.children.length;
      collider = colliders.length;
    },
  };
}
