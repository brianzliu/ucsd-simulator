import * as THREE from 'three';
import { packLevels, usePacked } from './blockTexture';
import { graphics } from './device';
import { letGo } from './letGo';

/** Set on a canvas texture that is painted again during the game. */
export const markRedrawn = (texture: THREE.Texture): void => { texture.userData.redrawn = true; };

/** Packs a canvas into blocks for all textures that show it. Those that read it alike share one copy on the graphics card. */
function pack(canvas: HTMLCanvasElement, textures: Iterable<THREE.Texture>): void {
  const { width, height } = canvas, pixels = canvas.getContext('2d')?.getImageData(0, 0, width, height).data;
  if (!pixels) return;
  const packed = new Map<string, ReturnType<typeof packLevels>>();
  for (const texture of textures) {
    const flip = texture.flipY, colour = texture.colorSpace === THREE.SRGBColorSpace;
    const mipmaps = texture.generateMipmaps && texture.minFilter !== THREE.LinearFilter && texture.minFilter !== THREE.NearestFilter;
    const key = `${flip}${colour}${mipmaps}`;
    let levels = packed.get(key);
    if (!levels) packed.set(key, levels = packLevels(pixels, width, height, { flip, colour, mipmaps }));
    usePacked(texture, levels);
  }
  letGo(pixels);
}

/**
 * Lets go of the canvases behind the signs and patterns, as soon as the graphics card has a copy. There are some 280 MB
 * of them, and a phone closes a page that holds too much. Phones that can also get them as blocks, a quarter of the size.
 * Run it while the campus is built and once more at the end. A canvas has to be finished when its texture is first in the
 * scene, and textures made from the same canvas later would be empty: name those still to be copied in `keep`.
 */
export function releaseCanvases(renderer: THREE.WebGLRenderer, scene: THREE.Object3D, more: Iterable<unknown> = [], keep: readonly THREE.Texture[] = []): void {
  const kept = new Set(keep.map(({ source }) => source));
  const bySource = new Map<THREE.Source, Set<THREE.Texture>>();
  const add = (value: unknown): void => {
    if (!(value instanceof THREE.Texture) || !(value.image instanceof HTMLCanvasElement) || !value.image.width || kept.has(value.source)) return;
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
    const levels = graphics.packed && Math.min(image.width, image.height) >= 4;
    if (levels) pack(image, textures);
    for (const texture of textures) renderer.initTexture(texture);
    // Hundreds of uploads in one go keep their buffers in the graphics process, in the iPhone simulator for good.
    if (levels) renderer.getContext().flush();
    image.width = image.height = 0;
  }
}
