import * as THREE from 'three';
import { packLevels, usePacked } from '../engine/blockTexture';
import { graphics } from '../engine/device';
import { fetchCampus } from '../engine/download';
import { letGo } from '../engine/letGo';

/** What the soil is. Natural ground is grove floor, dry grass or scrub, told apart by the broad fields. */
export type GroundClass = 'natural' | 'lawn' | 'paved' | 'bed' | 'bare';
const CLASSES: GroundClass[] = ['lawn', 'paved', 'bed', 'bare'];

/** Metres either side of an outline that the stored distances resolve. */
const REACH = 4;
/** The borders of neighbouring classes may miss each other by a rounding step. */
const SEAM = 0.12;

export interface LandCover {
  minX: number; minZ: number; maxX: number; maxZ: number;
  width: number; height: number;
  /** Signed distances to the outlines of lawn, paving, bed and bare ground, four bytes per metre cell. */
  distances: Uint8Array;
  /** Canopy cover, aerial greenness and aerial brightness, four bytes per cell of four metres. */
  fields: Uint8Array;
  fieldWidth: number; fieldHeight: number;
}

let active: LandCover | null = null;
export const landCover = (): LandCover | null => active;
export function setLandCover(cover: LandCover | null): void { active = cover; }

/** Reads the file written by scripts/build_land_cover.py: planes of row-wise byte differences. */
export function decodeLandCover(buffer: ArrayBuffer): LandCover {
  const view = new DataView(buffer);
  if (String.fromCharCode(...new Uint8Array(buffer, 0, 4)) !== 'UCL1') throw new Error('Unsupported land cover format.');
  const [minX, minZ, maxX, maxZ] = [4, 8, 12, 16].map((o) => view.getInt32(o, true));
  const [width, height, fieldWidth, fieldHeight] = [20, 24, 28, 32].map((o) => view.getUint32(o, true));
  const planes = new Uint8Array(buffer, 36);
  let from = 0;
  const unpack = (w: number, h: number, count: number): Uint8Array => {
    const out = new Uint8Array(w * h * 4);
    for (let c = 0; c < count; c++) {
      let to = c;
      for (let row = 0; row < h; row++) {
        for (let i = 0, value = 0; i < w; i++, to += 4) out[to] = value = (value + planes[from++]) & 255;
      }
    }
    return out;
  };
  return { minX, minZ, maxX, maxZ, width, height, distances: unpack(width, height, 4), fields: unpack(fieldWidth, fieldHeight, 3), fieldWidth, fieldHeight };
}

/** Signed distance to the asphalt outlines, one byte per cell of two metres over the window of the land cover. */
interface Asphalt { width: number; height: number; data: Uint8Array }
let asphalt: Asphalt | null = null;
/** Metres either side of an asphalt edge that its distances resolve. */
const ASPHALT_REACH = 3;

/** Reads the file written by scripts/build_asphalt.py. */
export function decodeAsphalt(buffer: ArrayBuffer): Asphalt {
  const view = new DataView(buffer);
  if (String.fromCharCode(...new Uint8Array(buffer, 0, 4)) !== 'UCA1') throw new Error('Unsupported asphalt format.');
  const width = view.getUint32(4, true), height = view.getUint32(8, true), steps = new Uint8Array(buffer, 12), data = new Uint8Array(width * height);
  for (let row = 0, i = 0; row < height; row++) for (let k = 0, value = 0; k < width; k++, i++) data[i] = value = (value + steps[i]) & 255;
  return { width, height, data };
}

export async function preloadLandCover(): Promise<void> {
  const [cover, paving] = await Promise.all([fetchCampus('/data/ucsd_land_cover.bin.gz'), fetchCampus('/data/ucsd_asphalt.bin.gz')]);
  setLandCover(decodeLandCover(cover));
  asphalt = decodeAsphalt(paving);
  letGo(new Uint8Array(cover), new Uint8Array(paving));
}

function bilinear(data: Uint8Array, width: number, height: number, u: number, v: number, channel: number): number {
  const x = Math.max(0, Math.min(width - 1.001, u - 0.5)), y = Math.max(0, Math.min(height - 1.001, v - 0.5));
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, o = (j * width + i) * 4 + channel, row = width * 4;
  return (data[o] * (1 - fx) + data[o + 4] * fx) * (1 - fy) + (data[o + row] * (1 - fx) + data[o + row + 4] * fx) * fy;
}

/** The pictures of the maps that the shaders read. */
let pictures: THREE.DataTexture[] = [];

/**
 * Keeps only what people need to choose a place to stand: the outlines in cells of two metres, a quarter of the size.
 * For phones, once the campus is built. The graphics card keeps the full map.
 */
export function thinLandCover(upload: (texture: THREE.Texture) => void): void {
  const c = active;
  if (!c || !pictures.length) return;
  for (const picture of pictures) {
    upload(picture);
    (picture.image as unknown as { data: null }).data = null;
  }
  const width = c.width >> 1, height = c.height >> 1, row = c.width * 4, from = c.distances, distances = new Uint8Array(width * height * 4);
  for (let j = 0, o = 0; j < height; j++) for (let i = 0; i < width; i++) for (let k = 0, at = j * 2 * row + i * 8; k < 4; k++, at++, o++) {
    distances[o] = (from[at] + from[at + 4] + from[at + row] + from[at + row + 4] + 2) >> 2;
  }
  letGo(from);
  if (asphalt) letGo(asphalt.data);
  asphalt = null;
  pictures = [];
  active = { ...c, width, height, distances };
}

/** Ground class at a point and the metres to its edge. Null outside the mapped window. */
export function groundAt(x: number, z: number): { kind: GroundClass; depth: number } | null {
  const c = active;
  if (!c || x < c.minX || x > c.maxX || z < c.minZ || z > c.maxZ) return null;
  const u = (x - c.minX) * (c.width / (c.maxX - c.minX)), v = (z - c.minZ) * (c.height / (c.maxZ - c.minZ));
  let best = -REACH, kind: GroundClass = 'natural', second = -REACH;
  for (let k = 0; k < 4; k++) {
    const d = (bilinear(c.distances, c.width, c.height, u, v, k) - 128) * REACH / 127;
    if (d > best) { second = best; best = d; kind = CLASSES[k]; } else if (d > second) second = d;
  }
  return best > -SEAM ? { kind, depth: Math.min(best, -second) } : { kind: 'natural', depth: -best };
}

/** Canopy cover and aerial greenness, 0 to 1. */
export function broadFieldsAt(x: number, z: number): { canopy: number; green: number } {
  const c = active;
  if (!c) return { canopy: 0, green: 0.5 };
  const u = (x - c.minX) / 4, v = (z - c.minZ) / 4;
  return { canopy: bilinear(c.fields, c.fieldWidth, c.fieldHeight, u, v, 0) / 255, green: bilinear(c.fields, c.fieldWidth, c.fieldHeight, u, v, 1) / 255 };
}

const texture = (data: Uint8Array, width: number, height: number, format: THREE.PixelFormat = THREE.RGBAFormat, packed = false) => {
  const map = new THREE.DataTexture(data, width, height, format);
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  if (packed) usePacked(map, packLevels(data, width, height, { colour: false }));
  map.needsUpdate = true;
  return map;
};

/** Textures and window for shaders. `uLandWindow` is minX, minZ, 1/width, 1/depth; zero scale means no map. */
export function landCoverUniforms(): { uniforms: Record<string, THREE.IUniform>; textures: THREE.Texture[] } {
  const c = active;
  const distances = c ? texture(c.distances, c.width, c.height) : texture(new Uint8Array(4), 1, 1);
  // Only the broad fields are packed. The outlines have to meet to the centimetre, or slivers of other ground show between them.
  const fields = c ? texture(c.fields, c.fieldWidth, c.fieldHeight, THREE.RGBAFormat, graphics.packed) : texture(new Uint8Array([0, 128, 128, 0]), 1, 1);
  const paving = texture(asphalt?.data ?? new Uint8Array(1), asphalt?.width ?? 1, asphalt?.height ?? 1, THREE.RedFormat);
  pictures = [distances, fields, paving];
  return {
    textures: [distances, fields, paving],
    uniforms: {
      uAsphalt: { value: paving },
      uLand: { value: distances }, uLandFields: { value: fields },
      uLandWindow: { value: c ? new THREE.Vector4(c.minX, c.minZ, 1 / (c.maxX - c.minX), 1 / (c.maxZ - c.minZ)) : new THREE.Vector4() },
    },
  };
}

/** GLSL twin of `groundAt`: distances in metres to the four outlines. */
export const LAND_COVER_GLSL = /* glsl */ `
  uniform sampler2D uLand;
  uniform sampler2D uLandFields;
  uniform vec4 uLandWindow;
  bool landInside(vec2 p) {
    vec2 uv = (p - uLandWindow.xy) * uLandWindow.zw;
    return uLandWindow.z > 0.0 && uv.x > 0.0 && uv.y > 0.0 && uv.x < 1.0 && uv.y < 1.0;
  }
  vec4 landDistances(vec2 p) {
    return (texture2D(uLand, (p - uLandWindow.xy) * uLandWindow.zw) * 255.0 - 128.0) * ${(REACH / 127).toFixed(6)};
  }
  vec3 landFields(vec2 p) { return texture2D(uLandFields, (p - uLandWindow.xy) * uLandWindow.zw).rgb; }
`;
/** Metres into the asphalt, negative on concrete. Goes after LAND_COVER_GLSL. */
export const ASPHALT_GLSL = /* glsl */ `
  uniform sampler2D uAsphalt;
  float asphaltDepth(vec2 p) {
    return (texture2D(uAsphalt, (p - uLandWindow.xy) * uLandWindow.zw).r * 255.0 - 128.0) * ${(ASPHALT_REACH / 127).toFixed(6)};
  }
`;
export const LAND_SEAM = SEAM;
