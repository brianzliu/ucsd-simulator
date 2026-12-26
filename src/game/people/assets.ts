/**
 * Loads the people built by scripts/build_people.py (MakeHuman CC0 assets, see docs/people.md).
 * Every person of one template shares its geometry. Colours and hidden add-ons live in the bone texture.
 */
import * as THREE from 'three';
import { graphics, handheld } from '../../engine/device';
import { fetchBlob, fetchCampus, fetchCampusJson } from '../../engine/download';
import { letGo } from '../../engine/letGo';
import { loadPhoneTextures, phoneTexture } from '../../engine/phoneTextures';
import { loadBeachwear, type Beachwear } from './beachwear';

export type PartName =
  | 'skin' | 'eyes' | 'lashes' | 'teeth' | 'hair' | 'top' | 'inner' | 'bottom' | 'shoes' | 'pack' | 'straps'
  | 'headphones' | 'glasses' | 'cap' | 'helmet' | 'phone';

export type Family = 'white' | 'east_asian' | 'south_asian' | 'hispanic' | 'black';

interface TemplateRecord {
  id: string;
  family: Family;
  masculine: boolean;
  old: number;
  hair: number;
  height: number;
  joints: [number, number, number][];
  knuckles: Record<'indexL' | 'indexR' | 'littleL' | 'littleR', [number, number, number]>;
  soles: Record<'L' | 'R', { x: number; heel: number; ball: number; toe: number }>;
  layers: Partial<Record<PartName, string>>;
  vertices: number;
  bounds: [number[], number[]];
  levels: number[];
  position: number; normal: number; uv: number; joint: number; weight: number; layer: number; part: number; index: number;
}

interface PeopleManifest {
  bones: [string, number][];
  parts: PartName[];
  layers: string[];
  means: [number, number, number][];
  strips: number[];
  layerSize: number;
  people: TemplateRecord[];
}

export interface PersonTemplate extends TemplateRecord {
  /** One geometry per level of detail. They share every buffer and differ in draw range. */
  geometries: THREE.BufferGeometry[];
}

export interface PeopleAssets {
  bones: string[];
  parents: number[];
  boneIndex: Record<string, number>;
  parts: PartName[];
  templates: PersonTemplate[];
  byId: Map<string, PersonTemplate>;
  beachwear: Beachwear;
  layers: THREE.Texture;
  /** Average linear colour of each layer, used to turn a wanted colour into a tint. */
  layerMean(name: string): [number, number, number];
  layerMeanAt(index: number): [number, number, number];
}

const FOLDER = '/people/';
let loaded: PeopleAssets | null = null;
let pending: Promise<PeopleAssets> | null = null;

async function pixels(url: string): Promise<ImageData> {
  const bitmap = await createImageBitmap(await fetchBlob(url), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

/** Half the size, each texel the mean of four. */
function halved({ data, width, height }: ImageData): ImageData {
  const small = new ImageData(width / 2, height / 2), row = width * 4;
  for (let y = 0, o = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      for (let k = 0, i = y * row + x * 4; k < 4; k++, i++, o++) small.data[o] = (data[i] + data[i + 4] + data[i + row] + data[i + row + 4] + 2) >> 2;
    }
  }
  return small;
}

async function loadLayers(manifest: PeopleManifest): Promise<THREE.Texture> {
  if (graphics.packed) { await loadPhoneTextures(); return phoneTexture('people')!; }
  const size = manifest.layerSize / (handheld ? 2 : 1);
  const depth = manifest.layers.length;
  const data = new Uint8Array(size * size * 4 * depth);
  let first = 0;
  const starts = manifest.strips.map((count) => { const at = first; first += count; return at; });
  const loadStrip = async (k: number): Promise<void> => {
    let [colour, alpha] = await Promise.all([
      pixels(`${FOLDER}layers-${k}.webp`), pixels(`${FOLDER}layers-${k}-alpha.webp`),
    ]);
    if (handheld) [colour, alpha] = [halved(colour), halved(alpha)];
    const at = starts[k] * size * size * 4;
    data.set(colour.data, at);
    for (let i = 3; i < alpha.data.length; i += 4) data[at + i] = alpha.data[i - 3];
  };
  // A phone unpacks one strip at a time, because each takes 32 MB until it is copied.
  if (handheld) for (const k of starts.keys()) await loadStrip(k);
  else await Promise.all([...starts.keys()].map(loadStrip));
  const texture = new THREE.DataArrayTexture(data, size, size, depth);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.format = THREE.RGBAFormat;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  // The pixels live on the GPU after the first upload.
  texture.onUpdate = () => { letGo(data); (texture.image as unknown as { data: null }).data = null; texture.onUpdate = null!; };
  return texture;
}

function buildTemplate(record: TemplateRecord, bin: ArrayBuffer): PersonTemplate {
  const n = record.vertices;
  const [lo, hi] = record.bounds;
  const packed = new Uint16Array(bin, record.position, n * 3);
  const position = new Float32Array(n * 3);
  for (let i = 0; i < position.length; i++) position[i] = lo[i % 3] + (packed[i] / 65535) * (hi[i % 3] - lo[i % 3]);
  const attributes: Record<string, THREE.BufferAttribute> = {
    position: new THREE.BufferAttribute(position, 3),
    normal: new THREE.BufferAttribute(new Int8Array(bin, record.normal, n * 3), 3, true),
    uv: new THREE.BufferAttribute(new Uint16Array(bin, record.uv, n * 2), 2, true),
    skinIndex: new THREE.BufferAttribute(new Uint8Array(bin, record.joint, n * 4), 4),
    skinWeight: new THREE.BufferAttribute(new Uint8Array(bin, record.weight, n * 4), 4, true),
    aLayer: new THREE.BufferAttribute(new Uint8Array(bin, record.layer, n), 1),
    aPart: new THREE.BufferAttribute(new Uint8Array(bin, record.part, n), 1),
  };
  const total = record.levels.reduce((a, b) => a + b, 0);
  const index = new THREE.BufferAttribute(new Uint16Array(bin, record.index, total), 1);
  let start = 0;
  const sphere = new THREE.Sphere(new THREE.Vector3(0, record.height / 2, 0), record.height * 0.75);
  const geometries = record.levels.map((count) => {
    const geometry = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(attributes)) geometry.setAttribute(name, attribute);
    geometry.setIndex(index);
    geometry.setDrawRange(start, count);
    geometry.boundingSphere = sphere;
    start += count;
    return geometry;
  });
  return { ...record, geometries };
}

async function load(): Promise<PeopleAssets> {
  const manifest = await fetchCampusJson<PeopleManifest>(`${FOLDER}people.json`);
  const boneIndex = Object.fromEntries(manifest.bones.map((b, i) => [b[0], i]));
  const [bin, layers, beachwear] = await Promise.all([
    fetchCampus(`${FOLDER}people.bin.gz`), loadLayers(manifest), loadBeachwear(`${FOLDER}beachwear.bin.gz`, manifest.layers, manifest.parts, boneIndex),
  ]);
  const templates = manifest.people.map((record) => buildTemplate(record, bin));
  const means = new Map(manifest.layers.map((name, i) => [name, manifest.means[i]]));
  loaded = {
    bones: manifest.bones.map((b) => b[0]),
    parents: manifest.bones.map((b) => b[1]),
    boneIndex,
    parts: manifest.parts,
    templates,
    byId: new Map(templates.map((t) => [t.id, t])),
    beachwear,
    layers,
    layerMeanAt: (index) => manifest.means[index] ?? [0.5, 0.5, 0.5],
    layerMean: (name) => means.get(name) ?? [0.5, 0.5, 0.5],
  };
  return loaded;
}

/** Call once before creating any person. */
export function preloadPeople(): Promise<PeopleAssets> {
  pending ??= load();
  return pending;
}

export function peopleAssets(): PeopleAssets {
  if (!loaded) throw new Error('preloadPeople() must finish before people are created');
  return loaded;
}

export const peopleReady = (): boolean => loaded !== null;
