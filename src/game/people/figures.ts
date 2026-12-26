/**
 * Cheap people for the distance and for stands full of spectators. A dressed body is posed once, its coarsest level of
 * detail is thinned to a few hundred triangles with painted vertices, and one instanced mesh draws everyone who shares
 * a template. The vertex shader swings the limbs of walkers and lifts spectators out of their seats.
 */
import * as THREE from 'three';
import { peopleAssets, type PartName } from './assets';
import { bone } from './body';
import { Person } from './person';
import { OWN_COLOUR, type Look } from './wardrobe';

/** Parts too small to see from afar. */
const SKIP = new Set<PartName>(['eyes', 'lashes', 'teeth', 'headphones', 'glasses', 'phone', 'helmet']);
/** Which of the instance colours paints a part. The rest keep their own. */
const PAINT: Partial<Record<PartName, number>> = { top: 1, bottom: 2, pack: 3, straps: 3 };

export interface FigureShape { geometry: THREE.BufferGeometry; /** Own colours of the clothes, which a tint multiplies. */ mean: { top: THREE.Color | null; bottom: THREE.Color | null } }

/** Moves the vertices of the coarsest level by the bones as they stand now. */
function skin(person: Person): { position: Float32Array; region: Uint8Array; hand: Uint8Array } {
  const { mesh, template } = person.body, geometry = template.geometries[0];
  const bones = mesh.skeleton.boneTexture!.image.data as Float32Array;
  const p = geometry.getAttribute('position'), joints = geometry.getAttribute('skinIndex'), weights = geometry.getAttribute('skinWeight');
  const position = new Float32Array(p.count * 3), region = new Uint8Array(p.count), hand = new Uint8Array(p.count), { bones: names } = peopleAssets();
  const limb = peopleAssets().bones.map((name) => {
    const side = name.endsWith('L') ? 0 : 1;
    if (name.startsWith('thigh')) return 1 + side;
    if (/^(calf|foot|toes)/.test(name)) return 3 + side;
    if (name.startsWith('upperArm')) return 5 + side;
    if (/^(forearm|hand|finger|thumb)/.test(name)) return 7 + side;
    return name === 'head' ? 9 : 0;
  });
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let most = 0;
    for (let k = 0; k < 4; k++) {
      const w = weights.getComponent(i, k);
      if (w <= 0) continue;
      const j = joints.getComponent(i, k), m = j * 16;
      for (let c = 0; c < 3; c++) position[i * 3 + c] += w * (bones[m + c] * x + bones[m + 4 + c] * y + bones[m + 8 + c] * z + bones[m + 12 + c]);
      if (w > most) { most = w; region[i] = limb[j]; hand[i] = names[j] === 'handR' || /^(finger|thumb).*R$/.test(names[j]) ? 1 : 0; }
    }
  }
  return { position, region, hand };
}

export interface BakeOptions {
  /** Poses the body for the picture. Left out, it stands with its arms down, ready to walk. */
  pose?: (person: Person) => void;
  /** A second posture to blend into, such as cheering. */
  other?: (person: Person) => void;
  /** A third posture, the Triton sign. */
  sign?: (person: Person) => void;
  /** Size of the cells of the head. */
  head?: number;
  /** Size of the cells that merge vertices, in metres. */
  cell?: number;
}

/** `look` decides the template and the parts worn. Its colours for top, bottom and bag come from the instances instead. */
export function bakeFigure(look: Look, { pose, other, sign, cell = 0.055, head = cell * 0.8 }: BakeOptions = {}): FigureShape {
  const assets = peopleAssets(), ground = () => 0;
  const person = new Person(`figure_${look.template}`, { ...look, scale: 1, headphones: null });
  const settle = (set?: (person: Person) => void): ReturnType<typeof skin> => {
    set?.(person);
    person.gaze = null;
    for (let i = 0; i < 12; i++) person.update(0.12, 0, 0, 0, 0, ground);
    return skin(person);
  };
  const a = settle(pose), b = other ? settle(other) : null, c3 = sign ? settle(sign) : null;
  const { template } = person.body, source = template.geometries[3], index = source.getIndex()!;
  const parts = source.getAttribute('aPart'), layers = source.getAttribute('aLayer');
  const names = Object.values(template.layers);
  const layerMean = (n: number): [number, number, number] => assets.layerMeanAt(n);
  const tints = person.body.mesh.skeleton.boneTexture!.image.data as Float32Array, tintAt = 9 * 16 * 4;
  const merged = new Map<string, number>();
  const sums: number[][] = [], paint: number[] = [], region: number[] = [], remap = new Map<number, number>();
  // Thin hair cards do not survive the thinning, so the scalp itself takes the colour of the hair. The sockets are shaded a little.
  const rest = source.getAttribute('position'), { joint } = person.body.frame, eye = bone('eyeL') * 3, hairAt = tintAt + assets.parts.indexOf('hair') * 4;
  const hair = template.layers.hair && tints[hairAt + 3] > 0 ? assets.layerMean(template.layers.hair).map((v, c) => v * tints[hairAt + c]) : null;
  const paintOn = (i: number, part: number): 0 | 1 | 2 => {
    if (assets.parts[part] !== 'skin' || a.region[i] !== 9) return 0;
    const y = rest.getY(i) - joint[eye + 1], back = joint[eye + 2] - rest.getZ(i), side = Math.abs(rest.getX(i)) - joint[eye];
    if (hair && (y > 0.058 || (back > 0.075 && y > 0.075 - back * 0.9))) return 1;
    return back < 0.03 && Math.hypot(side, y) < 0.0135 ? 2 : 0;
  };
  const vertex = (i: number): number => {
    let at = remap.get(i);
    if (at !== undefined) return at;
    const part = parts.getX(i), size = a.region[i] === 9 ? head : c3 && a.hand[i] ? 0.014 : a.region[i] > 6 ? cell * 0.75 : cell;
    const key = [Math.round(a.position[i * 3] / size), Math.round(a.position[i * 3 + 1] / size), Math.round(a.position[i * 3 + 2] / size), a.region[i], part, paintOn(i, part)].join();
    at = merged.get(key);
    if (at === undefined) {
      merged.set(key, at = sums.length);
      sums.push(new Array(13).fill(0));
      paint.push(PAINT[assets.parts[part]] ?? 0);
      region.push(a.region[i]);
    }
    remap.set(i, at);
    const s = sums[at], mean = layerMean(layers.getX(i)), painted = paintOn(i, part);
    for (let c = 0; c < 3; c++) {
      s[c] += a.position[i * 3 + c];
      s[3 + c] += b ? b.position[i * 3 + c] : 0;
      s[10 + c] += c3 ? c3.position[i * 3 + c] : 0;
      s[6 + c] += painted === 1 ? Math.min(hair![c], 0.82) : Math.min((painted ? 0.45 : 1) * mean[c] * tints[tintAt + part * 4 + c], 0.82);
    }
    s[9]++;
    return at;
  };
  const triangles: number[] = [];
  const { start, count } = source.drawRange;
  for (let t = start; t < start + count; t += 3) {
    const part = parts.getX(index.getX(t));
    if (SKIP.has(assets.parts[part]) || tints[tintAt + part * 4 + 3] < 0) continue;
    const [i, j, k] = [vertex(index.getX(t)), vertex(index.getX(t + 1)), vertex(index.getX(t + 2))];
    if (i !== j && j !== k && k !== i) triangles.push(i, j, k);
  }
  const n = sums.length, at = (from: number): THREE.Float32BufferAttribute =>
    new THREE.Float32BufferAttribute(sums.flatMap((s) => [s[from] / s[9], s[from + 1] / s[9], s[from + 2] / s[9]]), 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', at(0));
  geometry.setAttribute('color', at(6));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  if (b) geometry.setAttribute('aOther', at(3));
  if (c3) geometry.setAttribute('aSign', at(10));
  const { frame } = person.body, limb = new Float32Array(n * 3);
  const hip = person.body.at[bone('thighL') * 3 + 1], shoulder = person.body.at[bone('upperArmL') * 3 + 1];
  for (let i = 0; i < n; i++) {
    const r = region[i];
    limb[i * 3] = r === 9 ? 0 : r;
    limb[i * 3 + 1] = r >= 5 ? shoulder : hip;
    limb[i * 3 + 2] = r >= 5 ? shoulder - frame.upperArm : hip - frame.thigh;
  }
  geometry.setAttribute('aLimb', new THREE.BufferAttribute(limb, 3));
  geometry.setAttribute('aPaint', new THREE.Float32BufferAttribute(paint, 1));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.4);
  const own = (part: 'top' | 'bottom'): THREE.Color | null => {
    const layer = template.layers[part];
    return layer && OWN_COLOUR.has(layer) && names.length ? new THREE.Color(...assets.layerMean(layer)) : null;
  };
  person.dispose();
  return { geometry, mean: { top: own('top'), bottom: own('bottom') } };
}

/** Uniforms shared by one material: the clock, and how many of the spectators are on their feet. */
export interface FigureUniforms { time: { value: number }; cheer: { value: number }; clap: { value: number }; /** How many hold up the Triton sign. */ sign: { value: number } }

export function figureMaterial(): { material: THREE.MeshStandardMaterial; uniforms: FigureUniforms } {
  const uniforms: FigureUniforms = { time: { value: 0 }, cheer: { value: 0 }, clap: { value: 0 }, sign: { value: 0 } };
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0, envMapIntensity: 0.4, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTime: uniforms.time, uCheer: uniforms.cheer, uClap: uniforms.clap, uSign: uniforms.sign });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec3 aLimb;
attribute float aPaint;
attribute vec3 iTop;
attribute vec3 iBottom;
attribute vec4 iPack;
// Step angle, swing, seed, side taken.
attribute vec4 iMotion;
#ifdef FIGURE_OTHER
attribute vec3 aOther;
uniform float uTime, uCheer, uClap;
#ifdef FIGURE_SIGN
attribute vec3 aSign;
uniform float uSign;
#endif
#endif
vec3 hinge(vec3 p, float at, float angle) {
  float c = cos(angle), s = sin(angle), y = p.y - at;
  return vec3(p.x, at + y * c - p.z * s, y * s + p.z * c);
}`)
      .replace('#include <color_vertex>', `#include <color_vertex>
  if (aPaint > 0.5) vColor.rgb = aPaint < 1.5 ? iTop : aPaint < 2.5 ? iBottom : iPack.rgb;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  if (aLimb.x > 0.5 && iMotion.y > 0.0) {
    float right = mod(aLimb.x, 2.0) < 0.5 ? 3.14159 : 0.0;
    float swing = sin(iMotion.x + right) * iMotion.y;
    if (aLimb.x < 4.5) {
      if (aLimb.x > 2.5) transformed = hinge(transformed, aLimb.z, max(0.0, cos(iMotion.x + right)) * iMotion.y * 1.7 + 0.05);
      transformed = hinge(transformed, aLimb.y, -swing);
    } else {
      if (aLimb.x > 6.5) transformed = hinge(transformed, aLimb.z, -iMotion.y * iMotion.y * 2.4);
      transformed = hinge(transformed, aLimb.y, swing * 0.8);
    }
  }
#ifdef FIGURE_OTHER
  {
    float seed = iMotion.z, keen = clamp((uCheer * iMotion.w * 1.5 - seed) * 3.0, 0.0, 1.0);
    float up = keen * keen * (3.0 - 2.0 * keen);
    transformed = mix(transformed, aOther, up);
#ifdef FIGURE_SIGN
    float shown = smoothstep(0.0, 1.0, clamp((uSign * iMotion.w * 1.6 - fract(seed * 7.3)) * 3.0, 0.0, 1.0));
    transformed = mix(transformed, aSign, shown);
    up *= 1.0 - shown;
#endif
    transformed.y += up * uClap * 0.05 * abs(sin(uTime * (5.0 + seed * 3.0) + seed * 40.0));
    transformed.x += 0.012 * sin(uTime * (0.6 + seed) + seed * 50.0) * smoothstep(0.5, 1.2, transformed.y);
    float hands = step(6.5, aLimb.x) * up * uClap;
    transformed.x *= 1.0 - hands * 0.5 * (0.5 + 0.5 * sin(uTime * (12.0 + seed * 5.0) + seed * 30.0));
  }
#endif`)
      .replace('#include <project_vertex>', `#include <project_vertex>
  if (aPaint > 2.5 && iPack.a < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
#ifdef FIGURE_OTHER
  // Whoever sits right where the camera is steps out of the picture.
  if (distance((modelMatrix * vec4(instanceMatrix[3].xyz + vec3(0.0, 1.0, 0.0), 1.0)).xyz, cameraPosition) < 1.9) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
#endif`);
  };
  material.customProgramCacheKey = () => 'figure';
  return { material, uniforms };
}

const paintOf = new THREE.Color();
/** An instanced mesh of one figure with room for `capacity` people. */
export class FigureBatch {
  readonly mesh: THREE.InstancedMesh;
  private readonly top: THREE.InstancedBufferAttribute;
  private readonly bottom: THREE.InstancedBufferAttribute;
  private readonly pack: THREE.InstancedBufferAttribute;
  private readonly motion: THREE.InstancedBufferAttribute;
  count = 0;

  constructor(private readonly shape: FigureShape, material: THREE.Material, readonly capacity: number) {
    const geometry = shape.geometry.clone();
    const add = (name: string, size: number): THREE.InstancedBufferAttribute => {
      const attribute = new THREE.InstancedBufferAttribute(new Float32Array(capacity * size), size);
      geometry.setAttribute(name, attribute);
      return attribute;
    };
    this.top = add('iTop', 3); this.bottom = add('iBottom', 3); this.pack = add('iPack', 4); this.motion = add('iMotion', 4);
    this.mesh = new THREE.InstancedMesh(geometry, material, capacity);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.raycast = () => {};
  }

  private colour(out: THREE.InstancedBufferAttribute, i: number, hex: number, mean: THREE.Color | null): void {
    paintOf.setHex(hex);
    if (mean) paintOf.multiply(mean);
    out.setXYZ(i, Math.min(paintOf.r, 0.82), Math.min(paintOf.g, 0.82), Math.min(paintOf.b, 0.82));
  }

  /** Dresses instance `i`. `side` is how keenly a spectator cheers. */
  dress(i: number, top: number, bottom: number, bag: number | null, seed = 0, side = 1): void {
    this.colour(this.top, i, top, this.shape.mean.top);
    this.colour(this.bottom, i, bottom, this.shape.mean.bottom);
    paintOf.setHex(bag ?? 0);
    this.pack.setXYZW(i, paintOf.r, paintOf.g, paintOf.b, bag === null ? 0 : 1);
    this.motion.setXYZW(i, 0, 0, seed, side);
  }

  /** Puts instance `i` at a point with its stride at `angle` radians. */
  place(i: number, x: number, y: number, z: number, yaw: number, scale = 1, angle = 0, swing = 0): void {
    const m = this.mesh.instanceMatrix.array as Float32Array, k = i * 16, c = Math.cos(yaw) * scale, s = Math.sin(yaw) * scale;
    m[k] = c; m[k + 1] = 0; m[k + 2] = -s; m[k + 3] = 0;
    m[k + 4] = 0; m[k + 5] = scale; m[k + 6] = 0; m[k + 7] = 0;
    m[k + 8] = s; m[k + 9] = 0; m[k + 10] = c; m[k + 11] = 0;
    m[k + 12] = x; m[k + 13] = y; m[k + 14] = z; m[k + 15] = 1;
    this.motion.setX(i, angle);
    this.motion.setY(i, swing);
  }

  /** Sends the first `count` people to the graphics card. */
  commit(count = this.count, dressed = true): void {
    this.mesh.count = count;
    this.mesh.visible = count > 0;
    if (!count) return;
    for (const [attribute, size] of [[this.mesh.instanceMatrix, 16], [this.motion, 4], ...dressed ? [[this.top, 3], [this.bottom, 3], [this.pack, 4]] as const : []] as const) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, count * size);
      attribute.needsUpdate = true;
    }
  }

  dispose(): void { this.mesh.geometry.dispose(); this.mesh.dispose(); }
}
