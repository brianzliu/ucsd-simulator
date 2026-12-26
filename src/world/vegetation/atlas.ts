import * as THREE from 'three';
import { graphics } from '../../engine/device';
import { fetchImage } from '../../engine/download';
import { phoneTexture } from '../../engine/phoneTextures';

/** Sprays of the leaf atlas in the order of scripts/build_plant_textures.py. */
export const ATLAS_CELLS = ['gum', 'leaf', 'needle', 'fan', 'flesh', 'strap', 'blossom', 'sage', 'dense', 'plume', 'succulent', 'cover'] as const;
export type AtlasCell = typeof ATLAS_CELLS[number];
/** Layers of the bark array and the width of trunk that each scan covers, in metres. */
export const BARKS = { gum: 0, pine: 1, broadleaf: 2, palm: 3 } as const;
export type BarkKind = keyof typeof BARKS;
export const BARK_METERS: Record<BarkKind, number> = { gum: 1.8, pine: 1.3, broadleaf: 1.3, palm: 1.1 };
export const LEAF_ALPHA_TEST = 0.45;

const COLS = 4;
const ROWS = 3;
const BARK_SIZE = 768;
const BARK_LAYERS = 4;

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Texture coordinate of a point (s to the right, t up, both 0..1) inside a cell. */
export function cellUv(cell: AtlasCell, s: number, t: number): [number, number] {
  const i = ATLAS_CELLS.indexOf(cell);
  return [(i % COLS + s) / COLS, (Math.floor(i / COLS) + 1 - t) / ROWS];
}

/** Colour and relief of every leaf and bark. The images may arrive after the plants are built. */
export interface PlantTextures { leaves: THREE.Texture; relief: THREE.Texture; bark: { value: THREE.Texture } }

const loadImage = (name: string) => fetchImage(`/textures/plants/${name}.webp`);
let images: Promise<HTMLImageElement[]> | undefined;
let ready: HTMLImageElement[] | undefined;
let barkData: Uint8Array<ArrayBuffer> | undefined;

/** Loads the scans before the world is built. */
export function preloadPlantTextures(): Promise<unknown> {
  if (typeof document === 'undefined' || graphics.packed) return Promise.resolve();
  images ??= Promise.all(['leaves', 'leaves_surface', 'bark', 'bark_surface'].map(loadImage)).then((loaded) => {
    // Bark colour fills the first four layers, relief and gloss the next four.
    const canvas = document.createElement('canvas');
    canvas.width = BARK_SIZE;
    canvas.height = BARK_SIZE * BARK_LAYERS;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (ctx) {
      const bytes = BARK_SIZE * BARK_SIZE * BARK_LAYERS * 4;
      barkData = new Uint8Array(bytes * 2);
      loaded.slice(2).forEach((image, i) => {
        ctx.drawImage(image, 0, 0);
        barkData!.set(ctx.getImageData(0, 0, canvas.width, canvas.height).data, i * bytes);
      });
    }
    ready = loaded;
    return loaded;
  });
  return images.catch((error) => console.warn('Plant textures are missing:', error));
}

export function createPlantTextures(): PlantTextures {
  const [leaves, relief, trunks] = [phoneTexture('leaves'), phoneTexture('leaves_surface'), phoneTexture('bark')];
  if (leaves && relief && trunks) return { leaves, relief, bark: { value: trunks } };
  const texture = (image: HTMLImageElement | undefined, colorSpace: THREE.ColorSpace): THREE.Texture => {
    const map = image ? new THREE.Texture(image) : new THREE.DataTexture(new Uint8Array([176, 176, 160, 255]), 1, 1);
    map.flipY = false;
    map.colorSpace = colorSpace;
    map.minFilter = image ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter;
    map.generateMipmaps = !!image;
    map.anisotropy = 4;
    map.needsUpdate = true;
    return map;
  };
  const flat = new Uint8Array(BARK_LAYERS * 2 * 4).fill(140);
  const bark = barkData ? new THREE.DataArrayTexture(barkData, BARK_SIZE, BARK_SIZE, BARK_LAYERS * 2) : new THREE.DataArrayTexture(flat, 1, 1, BARK_LAYERS * 2);
  bark.wrapS = bark.wrapT = THREE.RepeatWrapping;
  bark.magFilter = THREE.LinearFilter;
  const loaded = barkData !== undefined;
  if (loaded) {
    bark.minFilter = THREE.LinearMipmapLinearFilter;
    bark.generateMipmaps = true;
    bark.anisotropy = 4;
    // The pixels live on the GPU after the first upload.
    barkData = undefined;
    bark.onUpdate = () => { (bark.image as unknown as { data: null }).data = null; bark.onUpdate = null!; };
  }
  bark.needsUpdate = true;
  return { leaves: texture(ready?.[0], THREE.SRGBColorSpace), relief: texture(ready?.[1], THREE.NoColorSpace), bark: { value: bark } };
}
