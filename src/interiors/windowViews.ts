/**
 * Rooms seen through the windows of their buildings. A sheet lies just in front of the drawn glass and lets its reflections
 * through, more of them by day and at a slant. What it shows is one of two things:
 *
 * - From some way off, and on phones, each pane traces the line of sight into a picture of the room, taken all round with the
 *   distance to everything (`scripts/interior_lab.mjs bake`). Tables and shelves move against each other as you pass.
 * - Close by on a computer, the real room is built and drawn behind the glass, with its people moving (`liveRoom.ts`).
 */
import * as THREE from 'three';
import { handheld } from '../engine/device';
import { drawn } from '../engine/quality';
import type { TimeOfDayLighting } from '../types/engine';
import { ROOMS } from './catalog';
import { LiveRoom } from './liveRoom';
import type { InteriorSite, RoomView } from './site';
import { FACE, FAR_FACE, unpackFar, VIEW_FAR, VIEW_GLSL, viewFile } from './viewCode';

const REACH = 80;
/** The real room is made when the glass is this near, and goes again beyond the second distance. */
const LIVE = 30, LIVE_END = 48;
/** Pictures held at once. One takes 32 MB of graphics memory on a computer and 5 MB on a phone. */
const HELD = handheld ? 3 : 6;
const COLOUR_FACE = handheld ? 512 : FACE, DISTANCE_FACE = handheld ? 256 : FAR_FACE;

const VERTEX = /* glsl */ `
  varying vec3 vAt, vOut;
  void main() {
    vec4 at = modelMatrix * vec4(position, 1.0);
    vAt = at.xyz;
    vOut = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * at;
  }`;

const FRAGMENT = /* glsl */ `
  uniform samplerCube uLight, uFar;
  uniform vec3 uEye;
  uniform float uGain, uClear, uReach, uShow, uLive;
  uniform sampler2D uRoom;
  uniform vec2 uScreen;
  varying vec3 vAt, vOut;
  ${VIEW_GLSL}
  float farAt(vec3 q) { return textureLod(uFar, vec3(-q.x, q.y, q.z), 0.0).r; }
  void main() {
    vec3 sight = vAt - cameraPosition;
    float away = length(sight), slant = -dot(sight, normalize(vOut)) / away;
    float fade = uShow * (1.0 - smoothstep(uReach * 0.7, uReach, away));
    if (slant <= 0.0 || fade <= 0.002) discard;
    vec3 ray = sight / away, start = vAt - uEye, room = vec3(0.0);
    float angle = length(fwidth(ray));
    if (uLive < 1.0) {

    // Walk along the line of sight until it goes through something in the picture, then close in on the place. Passing behind
    // a chair does not count: the picture knows nothing of what is there, so the sight goes on to what stands beyond.
    float t = 0.2, before = 0.0;
    bool behind = false;
    for (int i = 0; i < STEPS; i++) {
      vec3 at = start + ray * t;
      bool past = length(at) > farAt(at) + 0.05;
      if (past && !behind) {
        float a = before, b = t;
        for (int k = 0; k < 6; k++) {
          float middle = (a + b) * 0.5;
          vec3 m = start + ray * middle;
          if (length(m) > farAt(m) + 0.02) b = middle; else a = middle;
        }
        vec3 m = start + ray * b;
        if (length(m) - farAt(m) < 0.4) { t = b; break; }
      }
      behind = past;
      before = t;
      t = t * GROW + 0.08;
      if (t > ${VIEW_FAR.toFixed(1)}) break;
    }
    vec3 q = start + ray * t;
    float level = log2(max(1.0, angle * (away + t) / max(length(q), 0.3) * ${(COLOUR_FACE / 1.5708).toFixed(1)}));
    room = unpackLight(textureLod(uLight, vec3(-q.x, q.y, q.z), level).rgb);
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

export function paneMaterial(view: RoomView): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    name: 'room-behind-glass', vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
    defines: { STEPS: handheld ? 22 : 40, GROW: handheld ? '1.2' : '1.1' },
    uniforms: { uLight: { value: null }, uFar: { value: null }, uEye: { value: new THREE.Vector3(...view.eye) }, uGain: { value: 1 }, uClear: { value: 1 }, uReach: { value: view.reach ?? REACH }, uShow: { value: 0 }, uLive: { value: 0 }, uRoom: { value: null }, uScreen: { value: new THREE.Vector2(1, 1) } },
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
  const whole = await picture(url), size = whole.width / 3, step = size / DISTANCE_FACE;
  const page = document.createElement('canvas');
  page.width = whole.width; page.height = whole.height;
  const ink = page.getContext('2d', { willReadFrequently: true })!;
  ink.drawImage(whole, 0, 0); whole.close();
  const { data } = ink.getImageData(0, 0, page.width, page.height), half = new Uint16Array(65536);
  for (let i = 0; i < 65536; i++) half[i] = THREE.DataUtils.toHalfFloat(unpackFar(i >> 8, i & 255));
  const faces = Array.from({ length: 6 }, (_, i) => {
    const out = new Uint16Array(DISTANCE_FACE * DISTANCE_FACE), left = (i % 3) * size, top = Math.floor(i / 3) * size;
    for (let y = 0; y < DISTANCE_FACE; y++) for (let x = 0; x < DISTANCE_FACE; x++) {
      const from = ((top + Math.floor((y + 0.5) * step)) * page.width + left + Math.floor((x + 0.5) * step)) * 4;
      out[y * DISTANCE_FACE + x] = half[data[from] << 8 | data[from + 1]];
    }
    return new THREE.DataTexture(out, DISTANCE_FACE, DISTANCE_FACE, THREE.RedFormat, THREE.HalfFloatType);
  });
  page.width = page.height = 0;
  const texture = new THREE.CubeTexture(faces as unknown as HTMLImageElement[]);
  texture.format = THREE.RedFormat; texture.type = THREE.HalfFloatType;
  texture.generateMipmaps = false;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export async function loadView(material: THREE.ShaderMaterial, site: string, view: string): Promise<void> {
  const [light, far] = await Promise.all([lightCube(viewFile(site, view)), farCube(viewFile(site, view, true))]);
  material.uniforms.uLight.value = light; material.uniforms.uFar.value = far;
}

export function dropView(material: THREE.ShaderMaterial): void {
  for (const name of ['uLight', 'uFar']) { (material.uniforms[name].value as THREE.Texture | null)?.dispose(); material.uniforms[name].value = null; }
}

interface Shown { site: string; view: RoomView; mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; box: THREE.Box3; state: 'none' | 'coming' | 'here' | 'missing'; away: number }

export class WindowViews {
  readonly group = new THREE.Group();
  private readonly shown: Shown[] = [];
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
      this.shown.push({ site: site.id, view, mesh, box: new THREE.Box3().setFromBufferAttribute(mesh.geometry.getAttribute('position') as THREE.BufferAttribute), state: 'none', away: Infinity });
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
      const { uniforms } = one.mesh.material, here = live?.ready && live.site === one.site;
      // Without a picture the panes stay empty until the real room is there.
      one.mesh.visible = one.state === 'here' || Boolean(here);
      if (!one.mesh.visible) { uniforms.uShow.value = uniforms.uLive.value = 0; continue; }
      uniforms.uShow.value = Math.min(1, uniforms.uShow.value + dt * 1.6);
      uniforms.uLive.value = here ? one.state === 'here' ? Math.min(1, uniforms.uLive.value + dt * 2) : 1 : 0;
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
    for (const one of this.shown) one.away = one.box.distanceToPoint(this.eye);
    const near = [...this.shown].sort((a, b) => a.away - b.away);
    this.choose(near[0]);
    const wanted = new Set(near.filter(({ away, view, state }) => state !== 'missing' && away < (view.reach ?? REACH) + 15).slice(0, HELD));
    for (const one of this.shown) {
      if (one.state === 'here' && !wanted.has(one) && (one.away > (one.view.reach ?? REACH) + 40 || wanted.size >= HELD)) {
        one.state = 'none'; one.mesh.visible = false;
        dropView(one.mesh.material);
      } else if (one.state === 'none' && wanted.has(one)) {
        one.state = 'coming';
        loadView(one.mesh.material, one.site, one.view.id).then(() => { one.state = 'here'; }, () => { one.state = 'missing'; });
      }
    }
  }

  /** Builds the room nearest to the camera, one at a time, or lets it go. */
  private choose(nearest: Shown | undefined): void {
    const { live } = this;
    if (live) {
      const away = Math.min(...this.shown.filter(({ site }) => site === live.site).map((one) => one.away));
      if (away > LIVE_END || nearest!.site !== live.site && nearest!.away < away - 6) this.rest();
      return;
    }
    if (drawn.level === 'light' || this.building || !nearest || nearest.away > LIVE || this.broken.has(nearest.site)) return;
    this.building = true;
    const { site } = nearest;
    void ROOMS[site]().then(({ open }) => { if (this.building) this.live = new LiveRoom(site, open({ say: () => {} }), this.renderer); })
      .catch((error) => { console.warn(`The room ${site} could not be shown.`, error); this.broken.add(site); }).finally(() => { this.building = false; });
  }
  private readonly broken = new Set<string>();

  /** Puts the real room away, for when the player walks into one. */
  rest(): void {
    this.building = false;
    if (!this.live) return;
    for (const { mesh: { material: { uniforms } } } of this.shown) { uniforms.uLive.value = 0; uniforms.uRoom.value = null; }
    this.live.dispose(); this.live = null;
  }

  /** Loads what can be seen from the camera and shows it at once, for review pictures. */
  async settle(camera: THREE.PerspectiveCamera, lighting: TimeOfDayLighting): Promise<void> {
    this.wait = 0;
    this.update(0, camera, lighting);
    for (let i = 0; i < 200 && (this.building || this.live && !this.live.ready || this.shown.some(({ state }) => state === 'coming')); i++) await new Promise((resolve) => { setTimeout(resolve, 50); });
    // People are dressed two at a time.
    for (let i = 0; i < (this.live ? 60 : 1); i++) { this.wait = 1; this.update(i ? 1 / 30 : 1, camera, lighting); }
  }

  dispose(): void { this.rest(); for (const { mesh } of this.shown) { dropView(mesh.material); mesh.material.dispose(); mesh.geometry.dispose(); } }
}
const MATRIX = new THREE.Matrix4();
