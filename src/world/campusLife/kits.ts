/** Team colours and the few props that players carry. */
import * as THREE from 'three';
import type { Uniform } from '../../game/people/uniform';
import type { Look } from '../../game/people/wardrobe';

export const NAVY = 0x182b49, GOLD = 0xffcd00, WHITE = 0xeceae4, CARDINAL = 0x8c1420, USC_GOLD = 0xffc72c;
/** Bodies that wear shorts or leggings, and those in long trousers. */
export const SHORTS_MEN = ['black_m1', 'white_m1', 'hisp_m2'], SPORTY_WOMEN = ['white_f1', 'hisp_f2', 'black_f2', 'south_f2', 'east_f3', 'black_f3', 'white_f2'], LEGGY_WOMEN = ['white_f1', 'hisp_f2', 'black_f2', 'south_f2'], LONG_MEN = ['black_m2', 'white_m2', 'hisp_m1', 'east_m2', 'south_m2', 'hisp_m3'];
const SKINS = [0xe0b697, 0xc68e6a, 0x8a5a3c, 0x5f3b28, 0xd2a27e, 0xa9734f, 0x6f4630, 0xeac3a6];
const HAIRS = [0x2a1d15, 0x15100d, 0x4a3020, 0x6e4a2b, 0x1b1512, 0x8d6a3f];

/** What a team wears. Numbers are given out in the order of `NUMBERS`. */
export interface Team { pool: readonly string[]; wear: Uniform; cap?: number; shoes?: number }
export const NUMBERS = [1, 7, 4, 10, 23, 8, 11, 5, 21, 14, 9, 17, 3, 32, 6, 19, 25, 12, 2, 30];
export const TEAMS = {
  tritonSoccer: { pool: SHORTS_MEN, wear: { word: 'TRITONS', top: NAVY, trim: GOLD, bottom: NAVY, ink: WHITE, sleeve: 0.2, socks: NAVY, kneeSocks: true } },
  irvineSoccer: { pool: SHORTS_MEN, wear: { word: 'IRVINE', top: WHITE, trim: 0x2f6ea8, bottom: WHITE, ink: 0x24598c, sleeve: 0.2, socks: WHITE, kneeSocks: true } },
  clubGold: { pool: SPORTY_WOMEN, wear: { word: 'UC SAN DIEGO', top: GOLD, trim: NAVY, bottom: NAVY, ink: NAVY, sleeve: 0.17, socks: GOLD, kneeSocks: true } },
  clubBlue: { pool: SPORTY_WOMEN, wear: { top: 0x3a6fb0, trim: WHITE, bottom: 0x20242c, ink: WHITE, sleeve: 0.17, socks: 0x3a6fb0, kneeSocks: true } },
  recRed: { pool: SHORTS_MEN, wear: { top: 0xc5402f, trim: WHITE, bottom: 0x23262c, ink: WHITE, sleeve: 0.2, socks: 0x23262c, kneeSocks: true } },
  recWhite: { pool: SHORTS_MEN, wear: { top: 0xdfe3e6, trim: 0x2d3e66, bottom: 0x2d3e66, ink: 0x2d3e66, sleeve: 0.2, socks: WHITE, kneeSocks: true } },
  recGreen: { pool: SPORTY_WOMEN, wear: { top: 0x2f8f6b, trim: WHITE, bottom: 0x1f2a30, ink: WHITE, sleeve: 0.17, socks: 0x2f8f6b, kneeSocks: true } },
  recCream: { pool: SPORTY_WOMEN, wear: { top: WHITE, trim: 0x7c4aa0, bottom: 0x44506a, ink: 0x7c4aa0, sleeve: 0.17, socks: WHITE, kneeSocks: true } },
  tritonBaseball: { pool: LONG_MEN, cap: NAVY, shoes: 0x1d2027, wear: { word: 'TRITONS', top: WHITE, trim: NAVY, bottom: WHITE, ink: NAVY, sleeve: 0.24, under: NAVY, shorts: false, stripes: 'pin' } },
  beachBaseball: { pool: LONG_MEN, cap: 0x1f2126, shoes: 0x1d2027, wear: { word: 'LONG BEACH', top: 0xa9adb1, trim: 0x1f2126, bottom: 0xa9adb1, ink: 0x1f2126, sleeve: 0.24, under: 0x1f2126, shorts: false } },
  tritonSoftball: { pool: LEGGY_WOMEN, cap: GOLD, shoes: 0x1d2027, wear: { word: 'TRITONS', top: NAVY, trim: GOLD, bottom: WHITE, ink: GOLD, sleeve: 0.18, shorts: false } },
  fullertonSoftball: { pool: LEGGY_WOMEN, cap: 0x22335a, shoes: 0x1d2027, wear: { word: 'FULLERTON', top: 0xe0662a, trim: 0x22335a, bottom: 0xb4b8bc, ink: WHITE, sleeve: 0.18, shorts: false } },
  tritonHoops: { pool: SHORTS_MEN, wear: { word: 'UC SAN DIEGO', top: WHITE, trim: GOLD, bottom: WHITE, ink: NAVY, socks: WHITE } },
  tritonCheer: { pool: SPORTY_WOMEN, wear: { word: 'TRITONS', top: NAVY, trim: GOLD, bottom: NAVY, ink: GOLD, socks: WHITE } },
  tritonYell: { pool: SHORTS_MEN, wear: { word: 'TRITONS', top: GOLD, trim: NAVY, bottom: NAVY, ink: NAVY, sleeve: 0.2, socks: WHITE } },
  trojanHoops: { pool: SHORTS_MEN, wear: { word: 'USC', top: CARDINAL, trim: USC_GOLD, bottom: CARDINAL, ink: USC_GOLD, socks: WHITE } },
} satisfies Record<string, Team>;

/** The `n`th member of a team in its uniform, with their own number, skin and hair. */
export function kit({ pool, wear, cap = undefined, shoes = 0xe8e8e2 }: Team, n: number, extra: Look = {}): Look {
  const template = pool[n % pool.length];
  // The first of each body keeps their own colouring, and later ones differ.
  const again = Math.floor(n / pool.length), own = again === 0 ? {} : { skin: SKINS[(n * 5 + again) % SKINS.length], hair: HAIRS[(n * 3 + again) % HAIRS.length] };
  return { template, uniform: { number: NUMBERS[n % NUMBERS.length], ...wear }, top: wear.top, bottom: wear.bottom, shoes, bag: null, cap: cap ?? null, headphones: null, glasses: false, scale: 0.97 + ((n * 37) % 11) / 170, ...own, ...extra };
}
/** Plain team shirts for a casual game. */
export function bibs(pool: readonly string[], top: number, ink: number, bottom: number, numbered = true): Team {
  return { pool, wear: { top, trim: ink, ink, bottom, socks: 0xf0efe9, ...numbered ? {} : { number: -1 } } };
}
/** Black and white stripes over black trousers. */
export const REFEREE: Look = { uniform: { top: 0xf1f0ea, trim: 0x17181b, ink: 0x17181b, bottom: 0x17181b, sleeve: 0.24, shorts: false, stripes: 'referee' }, top: 0x8a8a88, bottom: 0x17181b, shoes: 0x17181b, bag: null, cap: null, headphones: null, glasses: false };

const cached = new Map<string, THREE.MeshStandardMaterial>();
export function paint(color: number, roughness = 0.7, extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  const key = `${color}_${roughness}_${JSON.stringify(extra)}`;
  let material = cached.get(key);
  if (!material) cached.set(key, material = new THREE.MeshStandardMaterial({ color, roughness, ...extra }));
  return material;
}

/** A picture wrapped round a ball: two or three colours painted by a function of direction. */
function ballTexture(at: (x: number, y: number, z: number) => string): THREE.MeshStandardMaterial {
  const canvas = document.createElement('canvas'), w = canvas.width = 128, h = canvas.height = 64, c = canvas.getContext('2d')!;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const a = i / w * Math.PI * 2, b = (j + 0.5) / h * Math.PI;
    c.fillStyle = at(Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b));
    c.fillRect(i, j, 1, 1);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.6 });
}

const balls = new Map<string, THREE.Material>();
export function ballSkin(kind: 'soccer' | 'baseball' | 'softball' | 'tennis' | 'basket' | 'volley'): THREE.Material {
  let skin = balls.get(kind);
  if (skin) return skin;
  const phi = (1 + Math.sqrt(5)) / 2, corners = [-1, 1].flatMap((a) => [-phi, phi].flatMap((b) => [[0, a, b], [a, b, 0], [b, 0, a]])).map(([x, y, z]) => new THREE.Vector3(x, y, z).normalize());
  skin = kind === 'soccer' ? ballTexture((x, y, z) => corners.some((p) => p.x * x + p.y * y + p.z * z > 0.93) ? '#1d2430' : '#f4f4ef')
    : kind === 'basket' ? ballTexture((x, y, z) => Math.abs(x) < 0.03 || Math.abs(y) < 0.03 || Math.abs(Math.abs(z) - 0.62) < 0.025 ? '#2a1a12' : '#c8662c')
      : kind === 'volley' ? ballTexture((x, y, z) => Math.abs(x) > Math.abs(y) && Math.abs(x) > Math.abs(z) ? '#f0c63a' : Math.abs(y) > Math.abs(z) ? '#f3f1ea' : '#2c5da0')
        : paint(kind === 'baseball' ? 0xf5f3ec : 0xd9ec3a, 0.75, kind === 'baseball' ? {} : { emissive: 0x4a5210 });
  balls.set(kind, skin);
  return skin;
}

/** Bats and rackets lie along +Z from the grip. */
export function bat(color = 0xc79a5b): THREE.Object3D {
  const profile = [[0.022, -0.06], [0.014, -0.045], [0.013, 0.2], [0.02, 0.38], [0.032, 0.56], [0.033, 0.76], [0.02, 0.79], [0, 0.79]].map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.Mesh(new THREE.LatheGeometry(profile, 10).rotateX(Math.PI / 2), paint(color, 0.45));
}
export function racket(color: number): THREE.Object3D {
  const group = new THREE.Group(), frame = paint(color, 0.4);
  const head = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.011, 6, 22).scale(1, 1.28, 1).rotateX(Math.PI / 2), frame);
  head.position.z = 0.44;
  const strings = new THREE.Mesh(new THREE.CircleGeometry(0.13, 18).scale(1, 1.28, 1).rotateX(-Math.PI / 2), paint(0xeef0e6, 0.8, { transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false }));
  strings.position.z = 0.44;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.36, 6).rotateX(Math.PI / 2), frame);
  shaft.position.z = 0.1;
  group.add(head, strings, shaft);
  return group;
}
/** A leather glove for the catching hand, worn over the fingers. */
export function glove(big = false): THREE.Object3D {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(big ? 0.15 : 0.13, 10, 7).scale(0.42, 1, 0.85), paint(0x8a5a30, 0.85));
  mesh.castShadow = true;
  return mesh;
}
