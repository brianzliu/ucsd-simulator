import * as THREE from 'three';
import { handheld } from './device';

export interface VehicleTextures {
  envMap: THREE.Texture;
  wheelRim: THREE.Texture;
}

export interface VehicleMaterialLibrary {
  vehicleTextures: VehicleTextures;
  chromeMat: THREE.MeshStandardMaterial;
  glassWindshieldMat: THREE.MeshStandardMaterial;
  wheelTireMat: THREE.MeshStandardMaterial;
  wheelRimMat: THREE.MeshStandardMaterial;
  wheelMaterials: THREE.MeshStandardMaterial[];
  headlightEmissiveMat: THREE.MeshStandardMaterial;
  taillightEmissiveMat: THREE.MeshStandardMaterial;
  amberSignEmissiveMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function createCanvas2D(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return { canvas, ctx };
}

function createFallbackDataTexture(r: number, g: number, b: number): THREE.DataTexture {
  const data = new Uint8Array([r, g, b, 255, r, g, b, 255, r, g, b, 255, r, g, b, 255]);
  const tex = new THREE.DataTexture(data, 2, 2, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createEnvTexture(): THREE.Texture {
  const created = createCanvas2D(256, 256);
  if (!created) return createFallbackDataTexture(160, 190, 220);
  const { canvas, ctx } = created;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#0068d6');
  grad.addColorStop(0.42, '#86c4f5');
  grad.addColorStop(0.52, '#ffe9a6');
  grad.addColorStop(0.58, '#26201c');
  grad.addColorStop(1, '#2f3238');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.needsUpdate = true;
  return tex;
}

function createWheelRimTexture(): THREE.Texture {
  const created = createCanvas2D(256, 256);
  if (!created) return createFallbackDataTexture(150, 158, 168);
  const { canvas, ctx } = created;
  ctx.fillStyle = '#1b1e23';
  ctx.fillRect(0, 0, 256, 256);

  // Outer tire sidewall
  ctx.fillStyle = '#24282e';
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();

  // Inner brake rotor dark disc
  ctx.fillStyle = '#101216';
  ctx.beginPath();
  ctx.arc(128, 128, 88, 0, Math.PI * 2);
  ctx.fill();

  // 5-spoke silver alloy rim
  ctx.strokeStyle = '#c8cfd6';
  ctx.lineWidth = 16;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(128 + Math.cos(a) * 84, 128 + Math.sin(a) * 84);
    ctx.stroke();
  }
  ctx.strokeStyle = '#d8dfe6';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 88, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#b9c0c8';
  ctx.beginPath();
  ctx.arc(128, 128, 22, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function smaller(img: HTMLImageElement): HTMLImageElement | HTMLCanvasElement {
  const made = createCanvas2D(img.naturalWidth / 2, img.naturalHeight / 2);
  if (!made) return img;
  made.ctx.imageSmoothingQuality = 'high';
  made.ctx.drawImage(img, 0, 0, made.canvas.width, made.canvas.height);
  return made.canvas;
}

function hydrateTextureAsync(
  target: THREE.Texture,
  url: string,
  options: { isEnvMap?: boolean; wrapS?: THREE.Wrapping; wrapT?: THREE.Wrapping } = {}
): void {
  target.colorSpace = THREE.SRGBColorSpace;
  if (options.isEnvMap) {
    target.mapping = THREE.EquirectangularReflectionMapping;
    target.generateMipmaps = false;
    target.minFilter = THREE.LinearFilter;
    target.magFilter = THREE.LinearFilter;
  } else {
    target.wrapS = options.wrapS ?? THREE.ClampToEdgeWrapping;
    target.wrapT = options.wrapT ?? THREE.ClampToEdgeWrapping;
    target.generateMipmaps = true;
    target.minFilter = THREE.LinearMipmapLinearFilter;
    target.magFilter = THREE.LinearFilter;
    target.anisotropy = 4;
  }

  if (typeof Image === 'undefined') return;

  try {
    const imgLoader = new THREE.ImageLoader();
    imgLoader.load(
      url,
      (img) => {
        // Dispose any existing WebGL2 immutable texStorage2D allocation first so
        // the 1024x1024 generated texture uploads cleanly instead of failing texSubImage2D.
        target.dispose();
        // The reflections of a phone are a quarter of the size, which its small screen does not show.
        target.image = handheld ? smaller(img) : img;
        target.needsUpdate = true;
      },
      undefined,
      (err) => {
        console.warn(`[vehicleMaterials] Failed to load texture ${url}:`, err);
      }
    );
  } catch {
    // Headless environment without browser image loader: keep procedural fallback
  }
}

let cachedVehicleTextures: VehicleTextures | null = null;
let cachedMaterialLib: VehicleMaterialLibrary | null = null;

/**
 * The sky that glass and paint reflect, and a drawn five-spoke wheel.
 */
export function loadVehicleTextures(): VehicleTextures {
  if (cachedVehicleTextures) return cachedVehicleTextures;

  const envMap = createEnvTexture();
  const wheelRim = createWheelRimTexture();

  hydrateTextureAsync(envMap, '/textures/vehicle_env.jpg', { isEnvMap: true });

  cachedVehicleTextures = { envMap, wheelRim };
  return cachedVehicleTextures;
}

/**
 * Creates a glossy automotive paint material with sky reflections
 * and clearcoat specular highlights.
 */
export function createVehiclePaintMaterial(
  colorHex: number,
  envMap: THREE.Texture,
  roughness = 0.22,
  metalness = 0.48
): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness,
    metalness,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
    envMap,
    envMapIntensity: 1.25,
  });
}

/**
 * Creates a highly reflective chrome material for bumpers, grilles, and trim.
 */
export function createChromeMaterial(envMap: THREE.Texture): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: 0xdce2e8,
    metalness: 0.92,
    roughness: 0.14,
    envMap,
    envMapIntensity: 1.7,
  });
}

/**
 * Returns the cached vehicle material and texture library.
 */
export function getVehicleMaterialLibrary(): VehicleMaterialLibrary {
  if (cachedMaterialLib) return cachedMaterialLib;

  const vehicleTextures = loadVehicleTextures();

  const chromeMat = createChromeMaterial(vehicleTextures.envMap);
  const glassWindshieldMat = new THREE.MeshPhysicalMaterial({
    color: 0x162432,
    roughness: 0.12,
    metalness: 0.18,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
    envMap: vehicleTextures.envMap,
    envMapIntensity: 1.55,
  });

  const wheelTireMat = new THREE.MeshStandardMaterial({
    color: 0x17191d,
    roughness: 0.88,
    metalness: 0.06,
  });
  const wheelRimMat = new THREE.MeshStandardMaterial({
    map: vehicleTextures.wheelRim,
    roughness: 0.44,
    metalness: 0.35,
    envMap: vehicleTextures.envMap,
    envMapIntensity: 0.65,
  });
  const wheelMaterials = [wheelTireMat, wheelRimMat, wheelRimMat];

  const headlightEmissiveMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xfff1b0,
    emissiveIntensity: 1.55,
    roughness: 0.25,
  });
  const taillightEmissiveMat = new THREE.MeshStandardMaterial({
    color: 0xb81d1d,
    emissive: 0xff2820,
    emissiveIntensity: 1.3,
    roughness: 0.28,
  });
  const amberSignEmissiveMat = new THREE.MeshStandardMaterial({
    color: 0x261a08,
    emissive: 0xffa820,
    emissiveIntensity: 1.4,
    roughness: 0.35,
  });

  cachedMaterialLib = {
    vehicleTextures,
    chromeMat,
    glassWindshieldMat,
    wheelTireMat,
    wheelRimMat,
    wheelMaterials,
    headlightEmissiveMat,
    taillightEmissiveMat,
    amberSignEmissiveMat,
    dispose: () => {
      chromeMat.dispose();
      glassWindshieldMat.dispose();
      wheelTireMat.dispose();
      wheelRimMat.dispose();
      headlightEmissiveMat.dispose();
      taillightEmissiveMat.dispose();
      amberSignEmissiveMat.dispose();
      vehicleTextures.envMap.dispose();
      vehicleTextures.wheelRim.dispose();
      cachedVehicleTextures = null;
      cachedMaterialLib = null;
    },
  };

  return cachedMaterialLib;
}
