import * as THREE from 'three';
import { proceduralSurfaceMaterial } from '../../../engine/proceduralSurface';
import type { DistrictMaterials } from '../facadeKit';

const caches = new WeakMap<DistrictMaterials, Palette>();
const walls = new Map<string, THREE.MeshStandardMaterial>();

/** World-space mottled wall or ground whose mean is the colour given (the kit's masonry() darkens its input). */
export function surface(color: number, kind: 'hard' | 'lawn' | 'mulch' = 'hard'): THREE.MeshStandardMaterial {
  const key = `${kind}_${color}`;
  let material = walls.get(key);
  if (!material) walls.set(key, material = proceduralSurfaceMaterial(kind, { color, roughness: 0.92 }));
  return material;
}

interface Coursing { w: number; h: number; joint: number; tone: number; line: number; bond?: boolean }

const COURSING_GLSL = /* glsl */ `
  if (abs(vPsNormal.y) < 0.5) {
    vec2 size = vec2(COURSE_W, COURSE_H), q = psProject(vPsWorld, abs(vPsNormal)), c = q / size;
    vec2 wide = fwidth(c);
    c.x += COURSE_BOND * floor(c.y);
    vec2 f = fract(c), d = min(f, 1.0 - f) * size;
    float seen = 1.0 - smoothstep(0.2, 0.7, max(wide.x, wide.y));
    float line = 1.0 - smoothstep(COURSE_JOINT, COURSE_JOINT * 1.6 + max(wide.x * size.x, wide.y * size.y), min(d.x, d.y));
    diffuseColor.rgb *= 1.0 + seen * (COURSE_TONE * (psHash(floor(c)) - 0.5) - COURSE_LINE * line);
  }`;

const coursed = new Map<string, THREE.MeshStandardMaterial>();

/** Block, brick or cladding panels, with their joints drawn in world space. Colours of one pattern share a shader. */
export function coursing(color: number, { w, h, joint, tone, line, bond = false }: Coursing): THREE.MeshStandardMaterial {
  const pattern = [w, h, joint, tone, line, bond].join('_'), key = `${color}_${pattern}`;
  let material = coursed.get(key);
  if (!material) {
    const made = proceduralSurfaceMaterial('hard', { color, roughness: 0.92 }), base = made.onBeforeCompile, baseKey = made.customProgramCacheKey();
    const glsl = Object.entries({ COURSE_W: w, COURSE_H: h, COURSE_JOINT: joint, COURSE_TONE: tone, COURSE_LINE: line, COURSE_BOND: bond ? 0.5 : 0 })
      .reduce((code, [name, value]) => code.replaceAll(name, value.toFixed(4)), COURSING_GLSL);
    made.onBeforeCompile = (shader, renderer) => {
      base.call(made, shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', `${glsl}\n#include <roughnessmap_fragment>`);
    };
    made.customProgramCacheKey = () => `${baseKey}|coursing-${pattern}`;
    coursed.set(key, material = made);
  }
  return material;
}

/** Split-face concrete block in running bond, as on the Fleet halls. */
export const blockwork = (color: number) => coursing(color, { w: 0.4, h: 0.2, joint: 0.006, tone: 0.2, line: 0.3, bond: true });
/** Large cladding panels with open joints. */
export const panelling = (color: number, w: number, h: number) => coursing(color, { w, h, joint: 0.012, tone: 0.05, line: 0.45 });

/** Window glass. The shared sky map reads brown on shaded walls, and the full night glow
 * tints it brown by day, so both are held back here. */
function windowGlass(m: DistrictMaterials, color: number) {
  const material = m.glass(color, 0x9c9480);
  material.envMapIntensity = 0.16;
  material.metalness = 0;
  return material;
}

/** Revelle colours, sampled by eye from the photographs in map-agents/areas/revelle/refs/SOURCES.md. */
const create = (m: DistrictMaterials) => ({
  white: surface(0xe9e6de),
  cream: surface(0xe6dfce),
  precast: surface(0xd6ccba),
  tan: surface(0xb7a68c),
  concrete: surface(0xbdb8ae),
  brick: surface(0xb4946a),
  roof: surface(0xc6c3bc),
  gravel: surface(0x9a8874),
  aggregate: surface(0xb09f80),
  frame: m.plain(0x45484b, 0.55, 0.4),
  aluminium: m.plain(0xb4b7b8, 0.45, 0.35),
  dark: m.plain(0x2b2c2d, 0.8),
  spandrel: m.plain(0x94928c, 0.7),
  blueSpandrel: m.plain(0xa9c0c9, 0.35, 0.1),
  solar: m.plain(0x1c2740, 0.3, 0.3),
  yellow: m.plain(0xe0a820, 0.6),
  glass: windowGlass(m, 0x4d6470),
  darkGlass: windowGlass(m, 0x27343a),
});
export type Palette = ReturnType<typeof create>;
export function palette(m: DistrictMaterials): Palette {
  let p = caches.get(m);
  if (!p) caches.set(m, p = create(m));
  return p;
}
