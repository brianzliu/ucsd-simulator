/**
 * Rooms seen through the windows of their buildings. A sheet lies just in front of the drawn glass and lets its reflections
 * through, more of them by day and at a slant. What it shows is one of two things:
 *
 * - From some way off, and on phones, a picture of the room (`scripts/interior_lab.mjs bake`). It is taken from outdoors and hangs a few
 *   metres behind the glass, so the room moves against the window frames as you pass. Geisel's tower,
 *   where one picture serves five floors, has pictures from inside, and each pane traces the line of sight into it with the distance to everything (`TRACED`).
 * - Close by on a computer, the real room is built and drawn behind the glass, with its people moving (`liveRoom.ts`).
 */
import * as THREE from 'three';
import { handheld } from '../engine/device';
import { drawn } from '../engine/quality';
import type { TimeOfDayLighting } from '../types/engine';
import { ROOMS } from './catalog';
import { breaths, LiveRoom } from './liveRoom';
import { standpoint, type InteriorSite, type RoomView } from './site';
import { FACE, FRONT, unpackFar, VIEW_FAR, VIEW_GLSL, viewFile } from './viewCode';

const REACH = 80;
/** The real room is made when the glass is this near, and goes again beyond so many times that. */
const LIVE = 30, LIVE_END = 1.5;
/** Milliseconds of each frame that may go into making a room while the player walks past. */
const BREATH = 5;
/** Pictures held at once. One takes 8 MB of graphics memory, and one from inside 32 MB on a computer. */
const HELD = handheld ? 5 : 12;
const COLOUR_FACE = handheld ? 512 : FACE;

const VERTEX = /* glsl */ `
  varying vec3 vAt, vOut;
  void main() {
    vec4 at = modelMatrix * vec4(position, 1.0);
    vAt = at.xyz;
    vOut = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * at;
  }`;

const FRAGMENT = /* glsl */ `
  uniform vec3 uEye;
  uniform float uGain, uClear, uReach, uShow, uLive;
  uniform sampler2D uRoom;
  uniform vec2 uScreen;
  varying vec3 vAt, vOut;
  ${VIEW_GLSL}
  #ifdef TRACED
  uniform samplerCube uLight, uFar;
  float farAt(vec3 q) { return textureLod(uFar, vec3(-q.x, q.y, q.z), 0.0).r; }
  #else
  uniform sampler2D uLight;
  uniform vec3 uWall;
  #endif
  void main() {
    vec3 sight = vAt - cameraPosition;
    float away = length(sight), slant = -dot(sight, normalize(vOut)) / away;
    float fade = uShow * (1.0 - smoothstep(uReach * 0.7, uReach, away));
    if (slant <= 0.0 || fade <= 0.002) discard;
    vec3 ray = sight / away, start = vAt - uEye, room = vec3(0.0);
    if (uLive < 1.0) {
    #ifdef TRACED
    // Walk along the line of sight until it goes through the walls or the furniture, then close in on the place.
    // The pane itself lies on the edge of the room, so what it hits before it is well inside does not count.
    float t = 0.2, before = 0.0;
    bool inside = false;
    for (int i = 0; i < STEPS; i++) {
      vec3 at = start + ray * t;
      bool beyond = length(at) > farAt(at);
      inside = inside || !beyond || t > 4.0;
      if (beyond && inside) {
        for (int k = 0; k < 7; k++) {
          float middle = (before + t) * 0.5;
          vec3 m = start + ray * middle;
          if (length(m) > farAt(m)) t = middle; else before = middle;
        }
        break;
      }
      before = t;
      t = t * GROW + 0.08;
      if (t > ${VIEW_FAR.toFixed(1)}) break;
    }
    vec3 q = start + ray * t;
    float level = log2(max(1.0, length(fwidth(ray)) * (away + t) / max(length(q), 0.3) * ${(COLOUR_FACE / 1.5708).toFixed(1)}));
    room = unpackLight(textureLod(uLight, vec3(-q.x, q.y, q.z), level).rgb);
    #else
    vec3 q = start + ray * clamp((uWall.z - dot(start.xz, uWall.xy)) / max(dot(ray.xz, uWall.xy), 0.02), 0.0, ${VIEW_FAR.toFixed(1)});
    float deep = max(dot(q.xz, uWall.xy), 0.1);
    vec2 at = vec2(dot(q.xz, vec2(-uWall.y, uWall.x)), q.y) / deep;
    room = unpackLight(texture2D(uLight, vec2(at.x + ${FRONT.side.toFixed(3)}, ${FRONT.up.toFixed(3)} - at.y) / vec2(${(FRONT.side * 2).toFixed(3)}, ${(FRONT.up + FRONT.down).toFixed(3)})).rgb);
    #endif
    }
    if (uLive > 0.0) room = mix(room, min(textureLod(uRoom, gl_FragCoord.xy / uScreen, 0.0).rgb, vec3(12.0)), uLive);
    room *= uGain * vec3(0.95, 1.0, 0.985);
    float mirror = 0.04 + 0.96 * pow(1.0 - slant, 5.0);
    gl_FragColor = vec4(room, fade * uClear * (1.0 - mirror));
    #include <colorspace_fragment>
  }`;

/** One flat sheet for all panes, facing whoever sees `from` on their left. */
export function paneGeometry(panes: RoomView['panes']): THREE.BufferGeometry {
  const at: number[] = [], out: number[] = [];
  for (const { from: [ax, az], to: [bx, bz], y0, y1 } of panes) {
    const l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l;
    at.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y0, az, bx, y1, bz, ax, y1, az);
    for (let i = 0; i < 6; i++) out.push(nx, 0, nz);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(out, 3));
  return geometry;
}

const planesOf = ({ panes }: RoomView): [number, number, number][] => panes.map(({ from: [ax, az], to: [bx, bz] }) => {
  const l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l;
  return [nx, nz, ax * nx + az * nz];
});

export function paneMaterial(view: RoomView): THREE.ShaderMaterial {
  const { eye, glass, away } = standpoint(view);
  return new THREE.ShaderMaterial({
    name: 'room-behind-glass', vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
    defines: glass ? {} : { TRACED: '', STEPS: handheld ? 22 : 40, GROW: handheld ? '1.2' : '1.1' },
    uniforms: { uLight: { value: null }, uFar: { value: null }, uWall: { value: new THREE.Vector3(-(glass?.nx ?? 0), -(glass?.nz ?? 0), away) }, uEye: { value: new THREE.Vector3(...eye) }, uGain: { value: 1 }, uClear: { value: 1 }, uReach: { value: view.reach ?? REACH }, uShow: { value: 0 }, uLive: { value: 0 }, uRoom: { value: null }, uScreen: { value: new THREE.Vector2(1, 1) } },
  });
}

/** By day the eye is used to the sun, so rooms look dim; after dark they shine. `night` runs from 0 to 1. */
export function lightPane(material: THREE.ShaderMaterial, view: RoomView, night: number): void {
  material.uniforms.uGain.value = 0.62 + 0.5 * night;
  material.uniforms.uClear.value = THREE.MathUtils.lerp(0.86 * (view.clear ?? 1), 0.97, night);
}

async function picture(url: string): Promise<ImageBitmap> {
  const reply = await fetch(url);
  // A missing file can come back as the page itself.
  if (!reply.ok || !reply.headers.get('content-type')?.startsWith('image/')) throw new Error(`No picture at ${url}`);
  return createImageBitmap(await reply.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
}

async function lightFront(url: string): Promise<THREE.Texture> {
  const whole = await picture(url), texture = new THREE.Texture(whole);
  texture.flipY = false; texture.anisotropy = 4;
  texture.onUpdate = () => { whole.close(); texture.onUpdate = null!; };
  texture.needsUpdate = true;
  return texture;
}

async function lightCube(url: string): Promise<THREE.CubeTexture> {
  const whole = await picture(url), size = whole.width / 3;
  const faces = await Promise.all(Array.from({ length: 6 }, (_, i) => createImageBitmap(whole, (i % 3) * size, Math.floor(i / 3) * size, size, size, {
    colorSpaceConversion: 'none', premultiplyAlpha: 'none', ...COLOUR_FACE < size ? { resizeWidth: COLOUR_FACE, resizeHeight: COLOUR_FACE, resizeQuality: 'medium' as const } : {},
  })));
  whole.close();
  const texture = new THREE.CubeTexture(faces as unknown as HTMLImageElement[]);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  // The bitmaps would otherwise stay in memory next to the copy on the graphics card.
  texture.onUpdate = () => { for (const one of faces) one.close(); texture.onUpdate = null!; };
  texture.needsUpdate = true;
  return texture;
}

/** Distances in metres. Eight bits would show as ripples, so the file splits each over two colours. */
async function farCube(url: string): Promise<THREE.CubeTexture> {
  const whole = await picture(url), size = whole.width / 3;
  const page = document.createElement('canvas');
  page.width = whole.width; page.height = whole.height;
  const ink = page.getContext('2d', { willReadFrequently: true })!;
  ink.drawImage(whole, 0, 0); whole.close();
  const { data } = ink.getImageData(0, 0, page.width, page.height);
  const faces = Array.from({ length: 6 }, (_, i) => {
    const out = new Uint16Array(size * size), left = (i % 3) * size, top = Math.floor(i / 3) * size;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const from = ((top + y) * page.width + left + x) * 4;
      out[y * size + x] = THREE.DataUtils.toHalfFloat(unpackFar(data[from], data[from + 1]));
    }
    return new THREE.DataTexture(out, size, size, THREE.RedFormat, THREE.HalfFloatType);
  });
  page.width = page.height = 0;
  const texture = new THREE.CubeTexture(faces as unknown as HTMLImageElement[]);
  texture.format = THREE.RedFormat; texture.type = THREE.HalfFloatType;
  texture.generateMipmaps = false;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

interface Picture { light: THREE.Texture; far: THREE.CubeTexture | null }
export async function loadPicture(site: string, view: string, traced: boolean): Promise<Picture> {
  const [light, far] = await Promise.all([(traced ? lightCube : lightFront)(viewFile(site, view)), traced ? farCube(viewFile(site, view, true)) : null]);
  return { light, far };
}
export function hang(material: THREE.ShaderMaterial, picture: Picture | null): void { material.uniforms.uLight.value = picture?.light ?? null; material.uniforms.uFar.value = picture?.far ?? null; }

interface Shown { site: string; traced: boolean; planes: [nx: number, nz: number, d: number][]; view: RoomView; live: number; picture: string; mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; box: THREE.Box3; away: number }

export class WindowViews {
  readonly group = new THREE.Group();
  private readonly shown: Shown[] = [];
  /** By site and view. Undefined until wanted, null while on its way, and false if there is no such file. Keys are never added or deleted during play, because Safari keeps the old tables. */
  private readonly pictures = new Map<string, Picture | null | false | undefined>();
  private wait = 0;
  private live: LiveRoom | null = null;
  private building = false;
  private readonly eye = new THREE.Vector3(); private readonly frustum = new THREE.Frustum(); private readonly glass = new THREE.Box3();

  constructor(sites: readonly InteriorSite[], private readonly renderer: THREE.WebGLRenderer) {
    this.group.name = 'window_views';
    for (const site of sites) for (const view of site.views) {
      const mesh = new THREE.Mesh(paneGeometry(view.panes), paneMaterial(view));
      mesh.name = `window_view_${site.id}_${view.id}`;
      mesh.visible = false; mesh.renderOrder = 2; mesh.raycast = () => {};
      this.group.add(mesh);
      this.shown.push({ site: site.id, view, traced: !standpoint(view).glass, planes: planesOf(view), live: site.live ?? LIVE, picture: `${site.id}/${view.like ?? view.id}`, mesh, box: new THREE.Box3().setFromBufferAttribute(mesh.geometry.getAttribute('position') as THREE.BufferAttribute), away: Infinity });
      this.pictures.set(`${site.id}/${view.like ?? view.id}`, undefined);
    }
  }

  /** Call before the campus is drawn. Pictures are fetched for the nearest windows and let go again behind the player. */
  update(dt: number, camera: THREE.PerspectiveCamera, lighting: TimeOfDayLighting): void {
    const night = THREE.MathUtils.smoothstep(lighting.windowEmissiveIntensity, 0.12, 0.8), { live } = this;
    camera.updateMatrixWorld();
    this.eye.setFromMatrixPosition(camera.matrixWorld);
    this.frustum.setFromProjectionMatrix(MATRIX.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    this.glass.makeEmpty();
    for (const one of this.shown) {
      const { uniforms } = one.mesh.material, here = live?.ready && live.site === one.site, picture = this.pictures.get(one.picture);
      // Without a picture the panes stay empty until the real room is there.
      one.mesh.visible = Boolean(picture || here);
      hang(one.mesh.material, picture || null);
      if (!one.mesh.visible) { uniforms.uShow.value = uniforms.uLive.value = 0; continue; }
      uniforms.uShow.value = Math.min(1, uniforms.uShow.value + dt * 1.6);
      uniforms.uLive.value = here ? picture ? Math.min(1, uniforms.uLive.value + dt * 2) : 1 : 0;
      lightPane(one.mesh.material, one.view, night);
      if (!here) continue;
      uniforms.uRoom.value = live!.target.texture;
      if (this.frustum.intersectsBox(one.box)) this.glass.union(one.box);
    }
    if (live?.ready && !this.glass.isEmpty()) {
      live.draw(this.renderer, camera, this.glass, dt, lighting);
      for (const { site, mesh } of this.shown) if (site === live.site) mesh.material.uniforms.uScreen.value.set(live.target.width, live.target.height);
    }
    if ((this.wait -= dt) > 0) return;
    this.wait = 0.4;
    for (const one of this.shown) {
      // Glass that faces away counts as far off, so that it takes no picture from what is in sight.
      const { x, z } = this.eye;
      one.away = one.box.distanceToPoint(this.eye) + (one.planes.some(([nx, nz, d]) => x * nx + z * nz > d) ? this.frustum.intersectsBox(one.box) ? 0 : 10 : 40);
    }
    const near = [...this.shown].sort((a, b) => a.away - b.away);
    // Behind coated glass there is nothing to see by day, so the real room can wait.
    this.choose(near.find(({ away, live: within, view }) => away < within && (night > 0.25 || away < LIVE || (view.clear ?? 1) > 0.3)));
    const wanted = new Set<string>();
    for (const { away, view, picture } of near) if (wanted.size < HELD && this.pictures.get(picture) !== false && away < (view.reach ?? REACH) + 15) wanted.add(picture);
    for (const [name, picture] of this.pictures) {
      if (!picture || wanted.has(name)) continue;
      const away = near.find((one) => one.picture === name)!;
      if (away.away < (away.view.reach ?? REACH) + 40 && wanted.size < HELD) continue;
      picture.light.dispose(); picture.far?.dispose();
      this.pictures.set(name, undefined);
      for (const one of this.shown) if (one.picture === name) hang(one.mesh.material, null);
    }
    for (const name of wanted) {
      if (this.pictures.get(name) !== undefined) continue;
      this.pictures.set(name, null);
      const [site, view] = name.split('/');
      loadPicture(site, view, near.find((one) => one.picture === name)!.traced).then((picture) => { this.pictures.set(name, picture); }, () => { this.pictures.set(name, false); });
    }
  }

  /** Builds the room nearest to the camera, one at a time, or lets it go. */
  private choose(nearest: Shown | undefined): void {
    const { live } = this;
    if (live) {
      const mine = this.shown.filter(({ site }) => site === live.site), away = Math.min(...mine.map((one) => one.away));
      if (away < mine[0].live * LIVE_END && (!nearest || nearest.site === live.site || nearest.away > away - 6)) return;
      this.rest();
    }
    if (drawn.level === 'light' || this.building || !nearest || this.broken.has(nearest.site)) return;
    this.building = true;
    const { site } = nearest;
    const turn = ++this.turn, wanted = (): boolean => turn === this.turn;
    void ROOMS[site]().then(({ open }) => open({ say: () => {}, pause: breaths(BREATH) })).then((cell) => {
      if (wanted()) this.live = new LiveRoom(site, cell, this.renderer); else cell.dispose();
    }).catch((error) => { console.warn(`The room ${site} could not be shown.`, error); this.broken.add(site); }).finally(() => { if (wanted()) this.building = false; });
  }
  private readonly broken = new Set<string>();
  /** Counts the rooms begun, so that one given up halfway is thrown away when it is done. */
  private turn = 0;

  /** Puts the real room away, for when the player walks into one, and the pictures too if memory is short. */
  rest(pictures = false): void {
    this.building = false; this.turn++;
    if (pictures) for (const [name, picture] of this.pictures) if (picture) { picture.light.dispose(); picture.far?.dispose(); this.pictures.set(name, undefined); }
    if (!this.live) return;
    for (const { mesh: { material: { uniforms } } } of this.shown) { uniforms.uLive.value = 0; uniforms.uRoom.value = null; }
    this.live.dispose(); this.live = null;
  }

  /** Loads what can be seen from the camera and shows it at once, for review pictures. */
  async settle(camera: THREE.PerspectiveCamera, lighting: TimeOfDayLighting): Promise<void> {
    this.wait = 0;
    this.update(0, camera, lighting);
    for (let i = 0; i < 200 && (this.building || this.live && !this.live.ready || [...this.pictures.values()].includes(null)); i++) await new Promise((resolve) => { setTimeout(resolve, 50); });
    // People are dressed two at a time.
    for (let i = 0; i < (this.live ? 60 : 1); i++) { this.wait = 1; this.update(i ? 1 / 30 : 1, camera, lighting); }
  }

  dispose(): void {
    this.rest();
    for (const picture of this.pictures.values()) if (picture) { picture.light.dispose(); picture.far?.dispose(); }
    for (const { mesh } of this.shown) { mesh.material.dispose(); mesh.geometry.dispose(); }
  }
}
const MATRIX = new THREE.Matrix4();
