import * as THREE from 'three';

/** Set on a canvas texture that is painted again during the game. */
export const markRedrawn = (texture: THREE.Texture): void => { texture.userData.redrawn = true; };

/**
 * Lets go of the canvases behind the signs and patterns of a finished world, as soon as the graphics card has a copy.
 * There are some 280 MB of them, and a phone closes a page that holds too much. Textures made from the same canvas
 * later would be empty, so call this after everything is built.
 */
export function releaseCanvases(renderer: THREE.WebGLRenderer, scene: THREE.Object3D, more: Iterable<unknown> = []): void {
  const bySource = new Map<THREE.Source, Set<THREE.Texture>>();
  const add = (value: unknown): void => {
    if (!(value instanceof THREE.Texture) || !(value.image instanceof HTMLCanvasElement)) return;
    const { source } = value;
    if (!bySource.has(source)) bySource.set(source, new Set());
    bySource.get(source)!.add(value);
  };
  const seen = new Set<THREE.Material>();
  scene.traverse((object) => {
    const { material } = object as THREE.Mesh;
    for (const one of Array.isArray(material) ? material : [material]) {
      if (!one || seen.has(one)) continue;
      seen.add(one);
      Object.values(one).forEach(add);
    }
  });
  for (const value of more) add(value);

  for (const textures of bySource.values()) {
    // Reflections are converted from the canvas when they are first drawn.
    if ([...textures].some((texture) => texture.userData.redrawn || texture.mapping !== THREE.UVMapping)) continue;
    const [{ image }] = textures as Iterable<{ image: HTMLCanvasElement }>;
    for (const texture of textures) renderer.initTexture(texture);
    image.width = image.height = 0;
  }
}
