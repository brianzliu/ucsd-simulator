import * as THREE from 'three';
import { makeSurfaceProcedural, proceduralSurfaceMaterial } from '../../../engine/proceduralSurface';
import type { DistrictMaterials } from '../facadeKit';
import { boardMarked } from '../muir/kit';

/** Courses of split shingles, 14 cm apart in height, drawn on any slope. */
const SHINGLES = /* glsl */ `
  {
    float row = vPsWorld.y / 0.14; float width = fwidth(row); float seen = 1.0 - smoothstep(0.3, 1.0, width);
    float along = abs(vPsNormal.x) > abs(vPsNormal.z) ? vPsWorld.z : vPsWorld.x;
    float tab = along / 0.22 + 0.5 * mod(floor(row), 2.0);
    float butt = 1.0 - smoothstep(0.06, 0.16 + width, fract(row));
    diffuseColor.rgb *= 1.0 + seen * (0.2 * (psHash(vec2(floor(tab), floor(row))) - 0.5) - 0.3 * butt);
    diffuseColor.rgb *= 0.92 + 0.16 * psFbm(vPsWorld.xz * 0.35);
  }`;

/** Upright boards or ribs on walls facing any way, with a little weathering. */
const boards = (board: number, tone: number, line: number, stain: number) => /* glsl */ `
  if (abs(vPsNormal.y) < 0.5) {
    vec2 q = psProject(vPsWorld, abs(vPsNormal));
    float b = q.x / ${board.toFixed(3)}; float width = fwidth(b); float f = fract(b);
    float seen = 1.0 - smoothstep(0.35, 1.1, width);
    float line = 1.0 - smoothstep(0.03, 0.1 + width, min(f, 1.0 - f));
    diffuseColor.rgb *= 1.0 + seen * (${tone.toFixed(3)} * (psHash(vec2(floor(b), 3.0)) - 0.5) - ${line.toFixed(3)} * line);
    diffuseColor.rgb *= 1.0 - ${stain.toFixed(3)} * smoothstep(0.52, 0.8, psFbm(vec2(q.x * 0.9, q.y * 0.07)));
  }`;

const boarded = (color: number, { board = 0.19, tone = 0.2, line = 0.3, stain = 0.1, roughness = 0.9, metalness = 0 }) =>
  marked(new THREE.MeshStandardMaterial({ color, roughness, metalness }), boards(board, tone, line, stain), `boards-${[board, tone, line, stain]}`);

function marked(material: THREE.MeshStandardMaterial, glsl: string, name: string) {
  const made = makeSurfaceProcedural(material, 'hard');
  const surface = made.onBeforeCompile, key = made.customProgramCacheKey();
  made.onBeforeCompile = (shader, renderer) => {
    surface.call(made, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', `${glsl}\n#include <roughnessmap_fragment>`);
  };
  made.customProgramCacheKey = () => `${key}|health-${name}`;
  return made;
}

/** At night some stretches of a floor are lit and others dark, instead of the whole sheet of glass. */
function roomByRoom(material: THREE.MeshStandardMaterial): void {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRoomAt;')
      .replace('#include <project_vertex>', /* glsl */ `#include <project_vertex>
  vec4 roomAt = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    roomAt = instanceMatrix * roomAt;
  #endif
  vRoomAt = (modelMatrix * roomAt).xyz;`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', /* glsl */ `#include <common>
  varying vec3 vRoomAt;
  float roomLit(vec2 cell) { vec2 p = fract(cell * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return step(0.56, fract((p.x + p.y) * p.x * 57.0)); }`)
      .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
  {
    // Rooms about 5 m wide, on both sides of a corner alike, with a soft change at the walls between them.
    vec2 at = vec2(dot(vRoomAt.xz, vec2(0.62, 0.79)) / 5.0, vRoomAt.y / 4.2), cell = floor(at);
    float turn = smoothstep(0.88, 1.0, fract(at.x));
    totalEmissiveRadiance *= 0.07 + 0.5 * mix(roomLit(cell), roomLit(cell + vec2(1.0, 0.0)), turn);
  }`);
  };
  material.customProgramCacheKey = () => 'health-rooms';
}

const cache = new WeakMap<DistrictMaterials, ReturnType<typeof make>>();

/** Colours read from the reference photographs, shared by every health sciences building. */
function make(m: DistrictMaterials) {
  const screen = (color: number, opacity: number) => new THREE.MeshStandardMaterial({
    color, roughness: 0.25, metalness: 0.15, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false,
  });
  /** District glazing with less of the warm street reflection, so shaded windows stay blue-grey. */
  const glazing = (color: number, night?: number) => {
    const material = m.glass(color, night);
    material.envMapIntensity = 0.6;
    material.metalness = 0.25;
    roomByRoom(material);
    return material;
  };
  return {
    roof: m.masonry(0xc9c5ba), roofWhite: m.masonry(0xe6e4dd), roofBrown: m.masonry(0x8a7466), gravel: m.masonry(0xb5ab98),
    concrete: boardMarked(m, 0xd9d0be, { board: 0.6, tone: 0.05, line: 0.08, stain: 0.14 }),
    concretePale: m.masonry(0xefeadf), concreteDark: m.masonry(0xb5aea2), aggregate: m.masonry(0xdcd3c4),
    travertine: boardMarked(m, 0xfaf0da, { board: 0.75, tone: 0.04, line: 0.1, stain: 0 }), limestone: m.masonry(0xfaf4e6), plaster: m.masonry(0xfffdf6), sand: m.masonry(0xe8d7bc),
    tan: m.masonry(0xc2a888), terracotta: m.masonry(0xe6b79c), orange: m.masonry(0xef9a6c), pink: m.masonry(0xe6b0a2), ochre: m.plain(0xd39a2c, 0.8), siding: m.plain(0x9c7a5c, 0.85), greySiding: m.plain(0x8d9396, 0.8), rust: m.plain(0xb5692f, 0.85),
    stone: m.masonry(0xcbb189), lime: m.plain(0xb3bf2e, 0.65), leaf: m.plain(0x5fa65a, 0.65), precast: m.masonry(0xe2cfb2), panel: m.masonry(0xf2f0ea), brick: m.masonry(0x93695a), block: m.masonry(0xd6d2c8),
    steel: m.plain(0xeceded, 0.5, 0.15), aluminium: m.plain(0xc6cbcd, 0.5, 0.12), rib: m.plain(0x9aa3a7, 0.5, 0.4),
    frame: m.plain(0xaeb4b6, 0.5, 0.15), rail: m.plain(0x6c7276, 0.5, 0.4), dark: m.plain(0x23292c, 0.45, 0.3),
    slate: m.plain(0x6d777d, 0.55, 0.25), charcoal: m.plain(0x3c4145, 0.55, 0.3), shingle: marked(new THREE.MeshStandardMaterial({ color: 0x7a6a60, roughness: 0.96 }), SHINGLES, 'shingles'), copper: m.plain(0x9cc7ac, 0.6, 0.1),
    copperDark: m.plain(0x3f6b63, 0.5, 0.25), wood: m.plain(0xb67a48, 0.7), red: m.plain(0xb84a32, 0.65), yellow: m.plain(0xd9a528, 0.7),
    white: m.plain(0xf4f4f0, 0.6), unit: m.plain(0xd2d3cf, 0.6, 0.15), solar: m.plain(0x35455f, 0.4, 0.2), black: m.plain(0x26272a, 0.7),
    glass: glazing(0x44687a, 0xb9cbd6), glassBlue: glazing(0x5b87a4, 0xb9d3e6), glassDark: glazing(0x2b4757, 0xa9bcc8), glassGreen: glazing(0x4d7772, 0xb9d6cd),
    glassNavy: glazing(0x2f5073, 0xa9bcd0), glassPale: glazing(0xa9bcc4, 0xe9eef0), hedge: m.plain(0x47613a, 1), soil: m.plain(0x6d5440, 1), flower: m.plain(0x8b6fae, 1),
    redwood: boarded(0xb67e5e, { board: 0.19, tone: 0.26, line: 0.42, stain: 0.18 }), timber: boarded(0x94614a, { board: 0.14, tone: 0.2, line: 0.34, stain: 0.2 }),
    steelPanel: boarded(0xb4babd, { board: 0.42, tone: 0.05, line: 0.2, stain: 0.05, roughness: 0.5, metalness: 0.35 }), trailer: boarded(0xdccfb6, { board: 0.3, tone: 0.03, line: 0.22, stain: 0.08 }), trailerGrey: boarded(0xc6c4b8, { board: 0.3, tone: 0.03, line: 0.22, stain: 0.08 }),
    corrugated: m.plain(0x9ea4a3, 0.45, 0.45), bronzeFrame: m.plain(0x4a3b32, 0.6, 0.25), brownRoof: m.masonry(0x7c5f50), soffit: m.plain(0xe9e4d8, 0.9), bronze: m.plain(0x2d2724, 0.42, 0.55),
    paving: m.masonry(0xd9d2c4), paver: m.masonry(0xb98a74), lawn: proceduralSurfaceMaterial('lawn', { color: 0x5f8742, roughness: 1 }),
    frit: m.plain(0xccd8df, 0.32, 0.12), fritDark: m.plain(0x9db0bd, 0.3, 0.15), fritDeep: m.plain(0x73889a, 0.35, 0.15), helipad: m.plain(0x8f3a30, 0.9),
    veil: screen(0xd8e6ea, 0.42), balustrade: screen(0xb8d5d3, 0.4),
  };
}

export type HealthPalette = ReturnType<typeof make>;

export function healthPalette(m: DistrictMaterials): HealthPalette {
  let palette = cache.get(m);
  if (!palette) cache.set(m, palette = make(m));
  return palette;
}
