/**
 * Surfaces for rooms. Patterned ones are painted on a canvas and laid in metres along the axes of the room, whatever the size of
 * the box they are on, so nothing stretches. Each call makes a new material that the room disposes of when the player leaves.
 */
import * as THREE from 'three';
import { seededRandom } from '../game/people/wardrobe';

type Extra = THREE.MeshStandardMaterialParameters;
export const plain = (color: number, roughness = 0.85, extra: Extra = {}): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
export const metal = (color = 0xc3c7ca, roughness = 0.35): THREE.MeshStandardMaterial => plain(color, roughness, { metalness: 0.55 });
/** Clear glass for inner walls and rails. */
export const glass = (color = 0xc4dbe4, opacity = 0.16): THREE.MeshStandardMaterial => plain(color, 0.06, { transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
/** A light fitting. There are no real lamps: the room is lit by `lighting` in `Room.open`. */
export const lamp = (color = 0xfff1d8, strength = 3): THREE.MeshStandardMaterial => plain(0xffffff, 0.5, { emissive: color, emissiveIntensity: strength });

export function canvas(width: number, height: number, draw: (ink: CanvasRenderingContext2D, w: number, h: number) => void, repeat = false): THREE.CanvasTexture {
  // The map check builds the campus in Node, where nothing can be painted.
  if (typeof document === 'undefined') return new THREE.CanvasTexture({ width: 1, height: 1 } as HTMLCanvasElement);
  const page = document.createElement('canvas');
  page.width = width; page.height = height;
  draw(page.getContext('2d')!, width, height);
  const texture = new THREE.CanvasTexture(page);
  texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8;
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** Lays the pattern of a material in metres along the axes of the room. `across` and `along` are the size of one tile of it. */
export function metric<M extends THREE.MeshStandardMaterial>(material: M, across: number, along = across): M {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      {
        vec4 roomAt = vec4(position, 1.0); vec3 roomUp = normal;
        #ifdef USE_INSTANCING
          roomAt = instanceMatrix * roomAt; roomUp = mat3(instanceMatrix) * roomUp;
        #endif
        vec3 side = abs(normalize(roomUp));
        vec2 laid = side.y > 0.7 ? roomAt.xz : side.x > side.z ? roomAt.zy : roomAt.xy;
        #ifdef USE_MAP
          vMapUv = laid / vec2(${across.toFixed(4)}, ${along.toFixed(4)});
        #endif
      }`);
  };
  material.customProgramCacheKey = () => `metric_${across}_${along}`;
  return material;
}

const hex = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;
/** The colour made lighter (above 1) or darker. */
export function shade(color: number, by: number): string {
  const part = (n: number): number => Math.max(0, Math.min(255, Math.round(((color >> n) & 255) * by)));
  return `rgb(${part(16)},${part(8)},${part(0)})`;
}
function speckle(ink: CanvasRenderingContext2D, w: number, h: number, key: string, count: number, size: number, colors: readonly string[]): void {
  const random = seededRandom(key);
  for (let i = 0; i < count; i++) {
    ink.fillStyle = colors[Math.floor(random() * colors.length)];
    const s = size * (0.4 + random()), x = random() * w, y = random() * h;
    ink.fillRect(x, y, s, s * (0.5 + random() * 0.8));
  }
}

export const terrazzo = (color = 0xcfcac0, joint = 1.5): THREE.MeshStandardMaterial => metric(plain(0xffffff, 0.35, { map: canvas(1024, 1024, (ink, w, h) => {
  ink.fillStyle = hex(color); ink.fillRect(0, 0, w, h);
  speckle(ink, w, h, `terrazzo${color}`, 9000, 6, [shade(color, 0.72), shade(color, 0.86), shade(color, 1.12), shade(color, 1.2), '#8d8478', '#6f6a63']);
  ink.strokeStyle = shade(color, 0.7); ink.lineWidth = 4; ink.strokeRect(0, 0, w, h);
}, true) }), joint);
/** Carpet tiles, turned a quarter one after another. `accent` colours a few of the threads. */
export const carpet = (color = 0x4a5460, accent = color, tile = 0.6): THREE.MeshStandardMaterial => metric(plain(0xffffff, 0.97, { map: canvas(512, 512, (ink, w) => {
  const random = seededRandom(`carpet${color}${accent}`), half = w / 2;
  for (const [x, y, turned] of [[0, 0, 0], [half, 0, 1], [0, half, 1], [half, half, 0]] as const) {
    ink.fillStyle = shade(color, turned ? 0.96 : 1.03); ink.fillRect(x, y, half, half);
    for (let i = 0; i < 900; i++) {
      const a = random() * half, b = random() * half, l = 10 + random() * 50;
      ink.fillStyle = random() < 0.12 ? hex(accent) : shade(color, 0.8 + random() * 0.4);
      if (turned) ink.fillRect(x + a, y + b, Math.min(l, half - a), 2); else ink.fillRect(x + a, y + b, 2, Math.min(l, half - b));
    }
  }
}, true) }), tile * 2);
export const boards = (color = 0xb98d5c, width = 0.14): THREE.MeshStandardMaterial => metric(plain(0xffffff, 0.5, { map: canvas(1024, 1024, (ink, w, h) => {
  const random = seededRandom(`boards${color}`), rows = 8, step = h / rows;
  for (let r = 0; r < rows; r++) {
    let x = -random() * w * 0.5;
    while (x < w) {
      const l = w * (0.45 + random() * 0.4);
      ink.fillStyle = shade(color, 0.88 + random() * 0.24); ink.fillRect(x, r * step, l, step);
      for (let i = 0; i < 16; i++) { ink.fillStyle = shade(color, 0.76 + random() * 0.3); ink.globalAlpha = 0.35; ink.fillRect(x, r * step + random() * step, l, 1 + random() * 2); ink.globalAlpha = 1; }
      ink.fillStyle = shade(color, 0.5); ink.fillRect(x, r * step, 2, step);
      x += l;
    }
    ink.fillStyle = shade(color, 0.55); ink.fillRect(0, r * step, w, 2);
  }
}, true) }), width * 14, width * 8);
/** Wood veneer for walls and joinery, with the grain upright on walls. */
export const veneer = (color = 0xb5854f, panel = 1.2): THREE.MeshStandardMaterial => metric(plain(0xffffff, 0.55, { map: canvas(512, 1024, (ink, w, h) => {
  const random = seededRandom(`veneer${color}`);
  ink.fillStyle = hex(color); ink.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { ink.fillStyle = shade(color, 0.8 + random() * 0.38); ink.globalAlpha = 0.25; ink.fillRect(random() * w, 0, 1 + random() * 5, h); }
  ink.globalAlpha = 1; ink.fillStyle = shade(color, 0.5); ink.fillRect(0, 0, 3, h); ink.fillRect(0, 0, w, 3);
}, true) }), panel, panel * 2);
export const tiles = (color = 0xe6e4de, size = 0.3, joint = 0xb9b6ae, stagger = false, roughness = 0.35): THREE.MeshStandardMaterial => metric(plain(0xffffff, roughness, { map: canvas(512, 512, (ink, w, h) => {
  const random = seededRandom(`tiles${color}`), n = 4, s = w / n;
  ink.fillStyle = hex(joint); ink.fillRect(0, 0, w, h);
  for (let r = 0; r < n; r++) for (let c = -1; c < n; c++) { ink.fillStyle = shade(color, 0.95 + random() * 0.1); if (c < 0) ink.fillStyle = hex(color); ink.fillRect(c * s + (stagger && r % 2 ? s / 2 : 0) + 2, r * s + 2, s - 4, s - 4); if (stagger && r % 2 && c === n - 1) { ink.fillRect(-s / 2 + 2, r * s + 2, s - 4, s - 4); } }
}, true) }), size * 4, size * 4 * (stagger ? 0.5 : 1));
/** Lay-in ceiling of mineral tiles in a white grid. */
export const ceilingTiles = (color = 0xe9e8e3, tile = 0.61): THREE.MeshStandardMaterial => metric(plain(0xffffff, 0.95, { emissive: color, emissiveIntensity: 0.16, map: canvas(512, 512, (ink, w, h) => {
  ink.fillStyle = hex(color); ink.fillRect(0, 0, w, h);
  speckle(ink, w, h, 'ceiling', 1500, 3, [shade(color, 0.86), shade(color, 0.92)]);
  ink.strokeStyle = '#ffffff'; ink.lineWidth = 12; ink.strokeRect(0, 0, w, h); ink.strokeStyle = shade(color, 0.8); ink.lineWidth = 2; ink.strokeRect(7, 7, w - 14, h - 14);
}, true) }), tile);
/** Concrete cast against boards. */
export const concrete = (color = 0xb3aea4, board = 0.15): THREE.MeshStandardMaterial => metric(plain(0xffffff, 0.92, { map: canvas(1024, 1024, (ink, w, h) => {
  const random = seededRandom(`concrete${color}`), n = 12, s = w / n;
  for (let i = 0; i < n; i++) { ink.fillStyle = shade(color, 0.93 + random() * 0.13); ink.fillRect(i * s, 0, s, h); }
  speckle(ink, w, h, 'pores', 1600, 5, [shade(color, 0.8), shade(color, 0.88), shade(color, 1.07)]);
  for (let i = 0; i < n; i++) { ink.fillStyle = shade(color, 0.78); ink.fillRect(i * s, 0, 2, h); }
}, true) }), board * 12);

/** Lettering or a picture on a flat board. Paint it at 200 or more pixels per metre. */
export const poster = (width: number, height: number, draw: (ink: CanvasRenderingContext2D, w: number, h: number) => void, glow = 0): THREE.MeshStandardMaterial => {
  const map = canvas(width, height, draw);
  return plain(glow ? 0x000000 : 0xffffff, 0.6, glow ? { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow } : { map });
};
