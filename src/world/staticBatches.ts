import { letGo } from '../engine/letGo';
import { handheld } from '../engine/device';
import { PagedMesh, PIECE_METERS, type PagePart } from '../engine/pagedMesh';
import * as THREE from 'three';

/** Pieces whose centres share a square this wide are kept side by side, so whole squares can still be culled. */
const TILE_METERS = 96;
/** Squares share a page while its corners can be counted in 16 bits. */
const PAGE_CORNERS = 65535;
/** Repeated parts are drawn as plain triangles below this total. */
const BAKED_TRIANGLES = 6000;
/** Moments at which moving parts are sampled to find them. */
const SAMPLE_SECONDS = [0, 1.7, 23.3, 131.9];
/** How much is joined in one go. */
const CORNERS_PER_REST = 600_000;
/** Unjoined geometry that may pile up. Joining more at once gives fewer, larger meshes. */
const PENDING_BYTES = 40e6;
const VARYING = ['position', 'normal', 'tangent', 'uv', 'uv1', 'color'];
/** Surface shaders (proceduralSurface.ts) that vary around the base colour. */
const PAINTED_SURFACES = new Set(['hard', 'asphalt']);
const MATERIAL_IDENTITY = new Set(['uuid', 'id', 'name', 'version', '_listeners']);

const IDENTITY = new THREE.Matrix4();

type Animate = (seconds: number) => void;
/** Hands finished geometry or a picture to the graphics card. The page's copy of a joined mesh is freed then (`releaseAfterUpload`). */
export type Upload = (item: THREE.BufferGeometry | THREE.Texture) => void;

/** Lets the browser clear away what the last piece of work left behind, and draw. */
export type Rest = () => Promise<void> | void;

interface Piece { paint: THREE.Color | null; pieceColours: boolean; geometry: THREE.BufferGeometry; matrix: THREE.Matrix4; start: number; count: number; level: number }
/** What draws the same, by map square (`alongCurve`). */
interface Look { area: string; material: THREE.Material; attributes: string[]; glows: boolean; castShadow: boolean; receiveShadow: boolean; renderOrder: number; squares: Map<number, Piece[]> }

const digits = new Float64Array(1), bits = new Uint32Array(digits.buffer);
let high = 0, low = 0;
function mix(value: number): void {
  digits[0] = value;
  for (let i = 0; i < 2; i++) {
    high = Math.imul(high ^ bits[i], 16777619) ^ (high >>> 15);
    low = Math.imul(low ^ bits[i], 2246822519) ^ (low >>> 13);
  }
}

/** What the animation callbacks change about an object, apart from uniforms, as one number. */
function stateOf(object: THREE.Object3D): number {
  object.updateMatrix();
  high = 2166136261 | 0;
  low = 374761393;
  mix(object.visible ? 1 : 0);
  const { elements } = object.matrix;
  for (let i = 0; i < 16; i++) mix(elements[i]);
  if (object instanceof THREE.Mesh) {
    const { attributes, drawRange } = object.geometry as THREE.BufferGeometry;
    mix(drawRange.count);
    for (const name in attributes) mix((attributes[name] as THREE.BufferAttribute).version);
    if (object instanceof THREE.InstancedMesh) { mix(object.count); mix(object.instanceMatrix.version); }
  }
  return (high >>> 0) * 2 ** 20 + (low >>> 12);
}

/** What the callbacks change about a material, such as the light of a lamp that blinks, as one number. */
function glowOf(material: THREE.Material): number {
  const { color, emissive, emissiveIntensity = 0 } = material as Partial<THREE.MeshStandardMaterial>;
  high = 2166136261 | 0;
  low = 374761393;
  mix(material.opacity); mix(material.visible ? 1 : 0); mix(emissiveIntensity);
  for (const tint of [color, emissive]) if (tint) { mix(tint.r); mix(tint.g); mix(tint.b); }
  return (high >>> 0) * 2 ** 20 + (low >>> 12);
}

/** Finds the objects the callbacks move, and adds the materials they change to `changing`. */
function findMoving(roots: readonly THREE.Object3D[], callbacks: readonly Animate[], changing: Set<THREE.Material>): Set<THREE.Object3D> {
  const moving = new Set<THREE.Object3D>(), seen = new Map<THREE.Object3D | THREE.Material, number>();
  if (!callbacks.length) return moving;
  for (const seconds of SAMPLE_SECONDS) {
    for (const animate of callbacks) animate(seconds);
    for (const root of roots) root.traverse((object) => {
      const state = stateOf(object), before = seen.get(object);
      if (before === undefined) seen.set(object, state);
      else if (before !== state) moving.add(object);
      if (!(object instanceof THREE.Mesh)) return;
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        const glow = glowOf(material), last = seen.get(material);
        if (last === undefined) seen.set(material, glow);
        else if (last !== glow) changing.add(material);
      }
    });
  }
  return moving;
}

const hasOwnShader = (material: THREE.Material): boolean => Object.hasOwn(material, 'onBeforeCompile');

function canBatch(material: THREE.Material, atOrigin: boolean): boolean {
  if (material.transparent || !material.visible || material instanceof THREE.ShaderMaterial) return false;
  // Surface shaders work in world space. Any other shader may read local positions.
  return !hasOwnShader(material) || atOrigin || material.userData.surfaceKind !== undefined;
}

/** Plain paint, whose colour can move into the vertices so that differently painted parts are drawn together. */
function isPaint(material: THREE.Material, emissive: ReadonlySet<THREE.Material>): material is THREE.MeshStandardMaterial {
  // The grass carpet reads the colour of lawns, beds and earth from their material.
  const plain = hasOwnShader(material) ? PAINTED_SURFACES.has(material.userData.surfaceKind) : !material.userData.surfaceKind;
  return material.type === 'MeshStandardMaterial' && plain && !emissive.has(material)
    && !Object.values(material).some((value) => value instanceof THREE.Texture);
}

/** Equal for materials that draw the same, but for the colour of paint, and that the day cycle treats alike. */
function lookOf(material: THREE.Material, emissive: ReadonlySet<THREE.Material>): string {
  const paint = isPaint(material, emissive);
  if (hasOwnShader(material) && !paint) return material.uuid;
  const parts: string[] = [material.type, String(emissive.has(material)), paint ? material.customProgramCacheKey() : ''];
  for (const [key, value] of Object.entries(material)) {
    if (MATERIAL_IDENTITY.has(key) || (paint && (key === 'color' || key === 'vertexColors' || key === 'userData'))) continue;
    if (paint && (key === 'roughness' || key === 'metalness')) {
      parts.push(`${key}:${Math.round(value as number * 20)}`);
      continue;
    }
    if (typeof value === 'function') {
      if (paint) continue;
      return material.uuid;
    }
    parts.push(`${key}:${value instanceof THREE.Texture ? value.uuid : JSON.stringify(value)}`);
  }
  return parts.join('|');
}

/** Place of a map square along a curve that keeps neighbours together (Morton order). */
function alongCurve(column: number, row: number): number {
  let place = 0;
  for (let bit = 0; bit < 12; bit++) place += ((column + 2048 >> bit & 1) + (row + 2048 >> bit & 1) * 2) * 4 ** bit;
  return place;
}

/**
 * Joins static meshes into pages of one material, in which every map square can still be drawn by itself.
 * The campus has some 8,000 separate pieces, and drawing them one by one costs more than the triangles do.
 * Skips whatever moves (`userData.moves` marks a group that `callbacks` do not always move), bends, is see-through, switches detail or has a shader that reads local positions.
 *
 * `add` takes the parts of the world as they are finished, and joins what has piled up once it is large. Holding
 * every piece of the campus until the end took 700 MB, and phones closed the page. Nothing may read the vertices of
 * a part after it has been added.
 */
export class StaticBatcher {
  private readonly group = new THREE.Group();
  private readonly paints = new Map<string, THREE.Material>();
  private readonly looks = new Map<THREE.Material, string>();
  private readonly batches = new Map<string, Look>();
  private readonly moving = new Set<THREE.Object3D>();
  /** Materials that callbacks change. A copy or a look-alike would not change with them. */
  private readonly changing = new Set<THREE.Material>();
  /** Geometry waiting to be joined, and its size. */
  private readonly waiting = new Set<THREE.BufferGeometry>();
  private bytes = 0;
  /** Fixed geometry with a shader of its own, such as roads. It stays apart but leaves the page as well. */
  private readonly apart = new Set<THREE.BufferGeometry>();

  constructor(private readonly world: THREE.Group, private readonly upload: Upload, private readonly rest: Rest) {
    this.group.name = 'static_batches';
  }

  /** Notes what `callbacks` move in these parts. Call it before `add`. */
  watch(parts: readonly THREE.Object3D[], callbacks: readonly Animate[]): void {
    for (const object of findMoving(parts, callbacks, this.changing)) this.moving.add(object);
  }

  /** `part` hangs directly on the world. `keep` stays apart. */
  async add(part: THREE.Object3D, emissive: readonly THREE.Material[], keep?: THREE.Object3D): Promise<void> {
    this.collect(part, new Set(emissive), keep);
    dropEmpty(part, this.moving);
    if (this.bytes > PENDING_BYTES) await this.flush();
    else await this.rest();
  }

  private collect(part: THREE.Object3D, glowing: ReadonlySet<THREE.Material>, keep?: THREE.Object3D): void {
    const { paints, looks, batches, moving, changing } = this, joined: THREE.Mesh[] = [];
    const centre = new THREE.Vector3(), span = new THREE.Vector3();
    part.updateWorldMatrix(true, true);
    for (const material of changing) looks.set(material, material.uuid);
    if (changing.size) glowing = new Set([...glowing, ...changing]);

    const paintFor = (look: string, from: THREE.Material): THREE.Material => {
      let paint = paints.get(look);
      if (!paint) {
        paint = from.clone();
        (paint as THREE.MeshStandardMaterial).color.set(0xffffff);
        paint.vertexColors = true;
        // Copies leave the shader behind.
        if (hasOwnShader(from)) Object.assign(paint, { onBeforeCompile: from.onBeforeCompile, customProgramCacheKey: from.customProgramCacheKey });
        paints.set(look, paint);
      }
      return paint;
    };

    const take = (mesh: THREE.Mesh, area: string): void => {
      const geometry = mesh.geometry as THREE.BufferGeometry;
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const { position } = geometry.attributes, total = geometry.index?.count ?? position?.count ?? 0;
      const instanced = mesh instanceof THREE.InstancedMesh ? mesh : null;
      if (!total || mesh instanceof THREE.SkinnedMesh || Object.keys(geometry.morphAttributes).length || geometry instanceof THREE.InstancedBufferGeometry) return;
      if (mesh.customDepthMaterial || !mesh.frustumCulled || mesh.layers.mask !== 1 || geometry.drawRange.count !== Infinity) return;
      if (Object.hasOwn(mesh, 'onBeforeRender') || Object.hasOwn(mesh, 'onBeforeShadow')) return;
      if (instanced && (instanced.instanceColor || instanced.count * total / 3 > BAKED_TRIANGLES)) return;
      const atOrigin = !instanced && mesh.matrixWorld.equals(IDENTITY);
      if (!materials.every((material) => canBatch(material, atOrigin))) return;
      // Extra attributes feed a custom shader.
      if (Object.keys(geometry.attributes).some((name) => !VARYING.includes(name)) && materials.some(hasOwnShader)) {
        if (!instanced) this.apart.add(geometry);
        return;
      }

      const groups = Array.isArray(mesh.material) ? geometry.groups : [{ start: 0, count: total, materialIndex: 0 }];
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      const places = instanced ? Array.from({ length: instanced.count }, (_, i) => {
        const matrix = new THREE.Matrix4();
        instanced.getMatrixAt(i, matrix);
        return matrix.premultiply(instanced.matrixWorld);
      }) : [mesh.matrixWorld];
      const longest = Math.max(...geometry.boundingBox!.getSize(span));
      for (const matrix of places) {
        geometry.boundingBox!.getCenter(centre).applyMatrix4(matrix);
        const square = alongCurve(Math.floor(centre.x / TILE_METERS), Math.floor(centre.z / TILE_METERS));
        const metres = longest * matrix.getMaxScaleOnAxis(), level = PIECE_METERS.findIndex((least) => metres >= least);
        for (const { start, count: size, materialIndex } of groups) {
          const material = materials[materialIndex ?? 0], count = Math.min(size, total - start);
          if (!material || count <= 0) continue;
          let look = looks.get(material);
          if (!look) looks.set(material, look = lookOf(material, glowing));
          const textured = (hasOwnShader(material) && !isPaint(material, glowing)) || Object.values(material).some((value) => value instanceof THREE.Texture);
          const paint = isPaint(material, glowing) ? material.color : null;
          const attributes = VARYING.filter((name) => geometry.attributes[name] && (textured || !(name.startsWith('uv') || name === 'tangent'))
            && (name !== 'color' || (material.vertexColors && !paint)));
          const shape = attributes.map((name) => name + geometry.attributes[name].itemSize).join();
          const key = [area, look, shape, mesh.castShadow, mesh.receiveShadow, mesh.renderOrder].join('|');
          let batch = batches.get(key);
          if (!batch) batches.set(key, batch = {
            area, material: paint ? paintFor(look, material) : material, attributes, glows: glowing.has(material),
            castShadow: mesh.castShadow, receiveShadow: mesh.receiveShadow, renderOrder: mesh.renderOrder, squares: new Map(),
          });
          let pieces = batch.squares.get(square);
          if (!pieces) batch.squares.set(square, pieces = []);
          pieces.push({ paint, pieceColours: material.vertexColors, geometry, matrix, start, count, level });
        }
      }
      joined.push(mesh);
      if (this.waiting.has(geometry)) return;
      this.waiting.add(geometry);
      for (const attribute of [...Object.values(geometry.attributes), geometry.index]) this.bytes += attribute?.array.byteLength ?? 0;
    };

    const visit = (object: THREE.Object3D, area: string): void => {
      if (object === keep || moving.has(object) || !object.visible || object instanceof THREE.LOD) return;
      if (object instanceof THREE.Mesh) take(object, area);
      for (const child of object.children) visit(child, area);
    };
    visit(part, part.name === 'ucsd_buildings_group' ? 'building' : 'ground');

    for (const mesh of joined) {
      // Children that stay, such as glass, hang on where the mesh was.
      if (mesh.children.length) {
        const holder = new THREE.Group();
        holder.name = mesh.name;
        holder.position.copy(mesh.position);
        holder.quaternion.copy(mesh.quaternion);
        holder.scale.copy(mesh.scale);
        mesh.parent!.add(holder);
        holder.add(...mesh.children);
      }
      mesh.removeFromParent();
    }
  }

  /** Joins what has piled up. The pieces are let go batch by batch. */
  async flush(): Promise<void> {
    let corners = 0;
    this.waiting.clear();
    this.bytes = 0;
    await this.rest();
    for (const [key, look] of this.batches) {
      this.batches.delete(key);
      const welded: Welded = new Map();
      let page: Piece[][] = [], room = 0;
      const close = async (): Promise<void> => {
        if (!page.length) return;
        const mesh = joinPage(look, page, welded);
        this.group.add(mesh);
        this.upload(mesh.geometry);
        corners += mesh.geometry.index!.count;
        page = [];
        room = 0;
        if (corners > CORNERS_PER_REST) { corners = 0; await this.rest(); }
      };
      for (const [, pieces] of [...look.squares].sort(([a], [b]) => a - b)) {
        const size = weldPieces(look.attributes, pieces, welded).reduce((sum, { kept }) => sum + kept.length, 0);
        if (room + size > PAGE_CORNERS) await close();
        // The longest come first, so that a far square can be drawn without its small pieces.
        page.push(pieces.sort((a, b) => a.level - b.level));
        room += size;
      }
      await close();
      for (const known of welded.values()) for (const { map, kept } of known.values()) letGo(map, kept);
    }
    for (const geometry of this.apart) {
      geometry.computeBoundingSphere();
      releaseAfterUpload(geometry);
      this.upload(geometry);
    }
    this.apart.clear();
    await this.rest();
  }

  /** Joins the last pieces and puts the result in the world, whose fixed objects need no new matrices after this. */
  async finish(): Promise<void> {
    await this.flush();
    const { world, moving } = this;
    world.add(this.group);
    world.updateMatrixWorld(true);
    dropEmpty(world, moving);
    /** Whether nothing in here moves. The renderer then need not go through it in every frame to place it. */
    const settle = (object: THREE.Object3D, carried: boolean): boolean => {
      if (object.userData.moves) return false;
      const moves = moving.has(object);
      if (!moves) object.matrixAutoUpdate = false;
      let still = !moves && !carried;
      for (const child of object.children) still = settle(child, moves || carried) && still;
      if (still) object.updateMatrixWorld = () => {};
      return still;
    };
    world.matrixAutoUpdate = false;
    for (const part of world.children) settle(part, false);
    slotTable = new Uint32Array(1 << 12);
    knownCorners = new Uint32Array(1 << 12);
  }
}

/** Joins neighbouring patches of a group whose children share one material and sit at the origin. */
export async function joinPatches(group: THREE.Object3D, tileMeters: number, upload: Upload, rest: Rest): Promise<void> {
  const tiles = new Map<string, THREE.Mesh[]>(), centre = new THREE.Vector3();
  for (const mesh of group.children as THREE.Mesh[]) {
    mesh.geometry.computeBoundingBox();
    mesh.geometry.boundingBox!.getCenter(centre);
    const key = `${Math.floor(centre.x / tileMeters)},${Math.floor(centre.z / tileMeters)}`;
    tiles.set(key, [...tiles.get(key) ?? [], mesh]);
  }
  for (const [first, ...others] of tiles.values()) {
    if (!others.length) { releaseAfterUpload(first.geometry); upload(first.geometry); continue; }
    const attributes = Object.keys(first.geometry.attributes);
    const pieces = [first, ...others].map(({ geometry }) => (
      { paint: null, pieceColours: false, geometry, matrix: IDENTITY, start: 0, count: geometry.index?.count ?? geometry.attributes.position.count, level: 0 }));
    const welded: Welded = new Map();
    first.geometry = joinPieces(attributes, pieces, weldPieces(attributes, pieces, welded));
    for (const known of welded.values()) for (const { map, kept } of known.values()) letGo(map, kept);
    for (const mesh of others) mesh.removeFromParent();
    others.length = 0;
    // Nothing else uses the arrays of a patch.
    for (const { geometry } of pieces) letGo(...[...Object.values(geometry.attributes), geometry.index!].map(({ array }) => array));
    upload(first.geometry);
    await rest();
  }
}

/** Removes groups that joining has emptied. What moves by itself may fill up later, like the beach once the player is near. */
function dropEmpty(object: THREE.Object3D, moving: ReadonlySet<THREE.Object3D>): void {
  // People are added to these groups later, when the player comes near.
  if (object.userData.moves) return;
  for (const child of [...object.children]) {
    dropEmpty(child, moving);
    if (child.type === 'Group' && !child.children.length && !moving.has(child)) child.removeFromParent();
  }
}

/** The story test casts rays at the drawn world. Add `release=1` to test the game as it is played. */
const KEEPS_GEOMETRY = import.meta.env?.DEV && typeof location !== 'undefined' && /[?&]storyTest=1(?!.*[?&]release=1)/.test(location.search);

/** Lets go of the page's copy of the numbers once the graphics card has its own. Only for geometry that nothing reads afterwards and that shares no arrays. */
function releaseAfterUpload(geometry: THREE.BufferGeometry): void {
  if (KEEPS_GEOMETRY) return;
  for (const attribute of [...Object.values(geometry.attributes), geometry.index]) {
    if (!(attribute instanceof THREE.BufferAttribute)) continue;
    attribute.onUpload(function (this: THREE.BufferAttribute) {
      const sent = this.array;
      this.array = sent.slice(0, 0);
      letGo(sent);
    });
  }
}

interface Corners { map: Uint32Array; kept: Uint32Array }
/** By geometry and stretch, so that copies of a part are welded once. */
type Welded = Map<THREE.BufferGeometry, Map<string, Corners>>;

/** Reused by every `weld`, and left empty after it. */
let slotTable = new Uint32Array(1 << 12), knownCorners = new Uint32Array(1 << 12);

/** Corners a piece really uses, with equal ones merged. `map` leads from the place in the index to the place in `kept`. */
function weld(geometry: THREE.BufferGeometry, names: readonly string[], start: number, count: number): Corners {
  const source = geometry.index, total = geometry.attributes.position.count;
  const columns: { bits: Uint32Array | THREE.TypedArray; size: number }[] = [];
  for (const name of names) {
    const attribute = geometry.attributes[name] as THREE.BufferAttribute | undefined;
    if (!attribute) continue;
    const array = attribute instanceof THREE.InterleavedBufferAttribute
      ? Float32Array.from({ length: total * attribute.itemSize }, (_, i) => attribute.getComponent(Math.floor(i / attribute.itemSize), i % attribute.itemSize)) : attribute.array;
    columns.push({ bits: array instanceof Float32Array ? new Uint32Array(array.buffer, array.byteOffset, array.length) : array, size: attribute.itemSize });
  }
  let slots = 16;
  while (slots < Math.min(total, count) * 2) slots *= 2;
  if (slotTable.length < slots) slotTable = new Uint32Array(slots);
  if (knownCorners.length < total) knownCorners = new Uint32Array(total * 2);
  const table = slotTable, known = knownCorners;
  const map = new Uint32Array(count), kept = new Uint32Array(Math.min(total, count));
  let size = 0;
  for (let i = 0; i < count; i++) {
    const corner = source ? source.getX(start + i) : start + i;
    if (known[corner]) { map[i] = known[corner] - 1; continue; }
    let hash = 2166136261;
    for (const { bits, size: width } of columns) for (let k = 0, o = corner * width; k < width; k++) hash = Math.imul(hash ^ bits[o + k], 16777619) ^ (hash >>> 13);
    let slot = (hash ^ (hash >>> 16)) & (slots - 1);
    for (; table[slot]; slot = (slot + 1) & (slots - 1)) {
      const other = kept[table[slot] - 1];
      let same = true;
      for (let c = 0; same && c < columns.length; c++) {
        const { bits, size: width } = columns[c];
        for (let k = 0; k < width; k++) if (bits[corner * width + k] !== bits[other * width + k]) { same = false; break; }
      }
      if (same) break;
    }
    if (!table[slot]) { kept[size++] = corner; table[slot] = size; }
    known[corner] = table[slot];
    map[i] = table[slot] - 1;
  }
  table.fill(0, 0, slots);
  for (let i = 0; i < count; i++) known[source ? source.getX(start + i) : start + i] = 0;
  if (size === kept.length) return { map, kept };
  const used = kept.slice(0, size);
  letGo(kept);
  return { map, kept: used };
}

function weldPieces(attributes: readonly string[], pieces: readonly Piece[], welded: Welded): Corners[] {
  return pieces.map(({ geometry, start, count, paint, pieceColours }) => {
    const names = paint && pieceColours ? [...attributes, 'color'] : attributes, key = `${start},${count},${names}`;
    let known = welded.get(geometry);
    if (!known) welded.set(geometry, known = new Map());
    let found = known.get(key);
    if (!found) known.set(key, found = weld(geometry, names, start, count));
    return found;
  });
}

/** Joins whole map squares, each with its pieces from long to short. */
function joinPage(look: Look, squares: readonly Piece[][], welded: Welded): PagedMesh {
  const pieces = squares.flat(), corners = weldPieces(look.attributes, pieces, welded);
  const geometry = joinPieces(look.attributes, pieces, corners), positions = geometry.attributes.position as THREE.BufferAttribute;
  const box = new THREE.Box3(), corner = new THREE.Vector3();
  let which = 0, index = 0, vertex = 0;
  const parts = squares.map((square): PagePart => {
    const start = index, ends: number[] = [];
    box.makeEmpty();
    for (const { level, count } of square) {
      while (ends.length < level) ends.push(index);
      index += count;
      for (const last = vertex + corners[which++].kept.length; vertex < last; vertex++) box.expandByPoint(corner.fromBufferAttribute(positions, vertex));
    }
    while (ends.length < PIECE_METERS.length) ends.push(index);
    return { start, ends, sphere: box.getBoundingSphere(new THREE.Sphere()) };
  });
  const mesh = new PagedMesh(geometry, look.material, parts, look.glows);
  mesh.name = `${look.area}_batch`;
  mesh.castShadow = look.castShadow;
  mesh.receiveShadow = look.receiveShadow;
  mesh.renderOrder = look.renderOrder;
  return mesh;
}

/** Joins pieces into one geometry: directions and colours take 16 bits each, which looks the same as plain numbers. On a phone directions take 8 bits, which saves 50 MB. */
function joinPieces(attributes: readonly string[], pieces: readonly Piece[], corners: readonly Corners[]): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  const first = pieces[0].geometry, indices = pieces.reduce((sum, { count }) => sum + count, 0);
  const vertices = corners.reduce((sum, { kept }) => sum + kept.length, 0);
  const sizes = attributes.map((name) => first.attributes[name].itemSize);
  const arrays = attributes.map((name, slot) => (name === 'normal' ? new (handheld ? Int8Array : Int16Array)(vertices * 4) : new Float32Array(vertices * sizes[slot])));
  const index = vertices > 65535 ? new Uint32Array(indices) : new Uint16Array(indices);
  const normalMatrix = new THREE.Matrix3(), unit = handheld ? 127 : 32767;
  const colours = pieces[0].paint ? new Float32Array(vertices * 3) : null, tint = new THREE.Color();
  let base = 0, next = 0;
  pieces.forEach(({ paint, pieceColours, geometry: source, matrix, count }, which) => {
    const { map, kept } = corners[which];
    normalMatrix.getNormalMatrix(matrix);
    attributes.forEach((name, slot) => {
      const from = source.attributes[name] as THREE.BufferAttribute, to = arrays[slot], { itemSize } = from;
      const raw = from instanceof THREE.InterleavedBufferAttribute || from.normalized ? null : from.array;
      if (name !== 'position' && name !== 'normal' && name !== 'tangent') {
        for (let n = 0, o = base * itemSize; n < kept.length; n++) for (let k = 0, i = kept[n]; k < itemSize; k++, o++) to[o] = raw ? raw[i * itemSize + k] : from.getComponent(i, k);
        return;
      }
      const e = name === 'normal' ? normalMatrix.elements : null, m = matrix.elements, stride = e ? 4 : itemSize;
      for (let n = 0, o = base * stride; n < kept.length; n++, o += stride) {
        const i = kept[n];
        const x = raw ? raw[i * itemSize] : from.getX(i), y = raw ? raw[i * itemSize + 1] : from.getY(i), z = raw ? raw[i * itemSize + 2] : from.getZ(i);
        let u = e ? e[0] * x + e[3] * y + e[6] * z : m[0] * x + m[4] * y + m[8] * z;
        let v = e ? e[1] * x + e[4] * y + e[7] * z : m[1] * x + m[5] * y + m[9] * z;
        let w = e ? e[2] * x + e[5] * y + e[8] * z : m[2] * x + m[6] * y + m[10] * z;
        if (name === 'position') {
          u += m[12]; v += m[13]; w += m[14];
        } else {
          const length = (Math.sqrt(u * u + v * v + w * w) || 1) / (e ? unit : 1);
          u /= length; v /= length; w /= length;
          if (e) { u = Math.round(u); v = Math.round(v); w = Math.round(w); }
        }
        to[o] = u; to[o + 1] = v; to[o + 2] = w;
        if (!e && itemSize === 4) to[o + 3] = from.getW(i);
      }
    });
    if (colours && paint) {
      const from = pieceColours ? source.attributes.color as THREE.BufferAttribute | undefined : undefined;
      for (let n = 0; n < kept.length; n++) {
        const { r, g, b } = from ? tint.fromBufferAttribute(from, kept[n]).multiply(paint) : paint, o = (base + n) * 3;
        colours[o] = r; colours[o + 1] = g; colours[o + 2] = b;
      }
    }
    // Mirrored parts keep their front faces.
    const flip = matrix.determinant() < 0;
    for (let i = 0; i < count; i++) {
      const corner = i % 3;
      index[next++] = base + map[flip && corner ? i + (corner === 1 ? 1 : -1) : i];
    }
    base += kept.length;
  });
  attributes.forEach((name, slot) => geometry.setAttribute(name, name === 'normal' ? new THREE.BufferAttribute(arrays[slot], 4, true)
    : name === 'color' && sizes[slot] === 3 ? colourAttribute(arrays[slot] as Float32Array) : new THREE.BufferAttribute(arrays[slot], sizes[slot])));
  if (colours) geometry.setAttribute('color', colourAttribute(colours));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.computeBoundingSphere();
  releaseAfterUpload(geometry);
  return geometry;
}

/** Colours above 1 keep their plain numbers. */
function colourAttribute(rgb: Float32Array): THREE.BufferAttribute {
  let plain = false;
  for (let i = 0; i < rgb.length && !plain; i++) plain = rgb[i] > 1 || rgb[i] < 0;
  if (plain) return new THREE.BufferAttribute(rgb, 3);
  const packed = new Uint16Array(rgb.length / 3 * 4);
  for (let i = 0, o = 0; i < rgb.length; i += 3, o += 4) {
    for (let k = 0; k < 3; k++) packed[o + k] = Math.round(rgb[i + k] * 65535);
    packed[o + 3] = 65535;
  }
  letGo(rgb);
  return new THREE.BufferAttribute(packed, 4, true);
}
