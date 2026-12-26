import * as THREE from 'three';
import { handheld } from './device';
import type { TimeOfDayLighting } from '../types/engine';
import { sideFogColour, updateSky } from './skyColours';

interface LightingKeyframe {
  hour: number;
  sunColor: number;
  sunIntensity: number;
  ambientSkyColor: number;
  ambientGroundColor: number;
  ambientIntensity: number;
  fogNear: number;
  fogFar: number;
  windowEmissiveIntensity: number;
  tint: [number, number, number];
}

const KEYFRAMES: LightingKeyframe[] = [
  {
    hour: 0.0,
    sunColor: 0x6f8ec9,
    sunIntensity: 0.42,
    ambientSkyColor: 0x455a92,
    ambientGroundColor: 0x2c3246,
    ambientIntensity: 1.25,
    fogNear: 75,
    fogFar: 580,
    windowEmissiveIntensity: 0.96,
    tint: [1.08, 1.12, 1.37],
  },
  {
    hour: 4.7,
    sunColor: 0x7b93c9,
    sunIntensity: 0.42,
    ambientSkyColor: 0x475a90,
    ambientGroundColor: 0x2d3346,
    ambientIntensity: 1.25,
    fogNear: 80,
    fogFar: 600,
    windowEmissiveIntensity: 0.9,
    tint: [1.08, 1.12, 1.37],
  },
  {
    hour: 5.1,
    sunColor: 0xa08cc4,
    sunIntensity: 0.13,
    ambientSkyColor: 0x4c5698,
    ambientGroundColor: 0x252838,
    ambientIntensity: 0.64,
    fogNear: 88,
    fogFar: 660,
    windowEmissiveIntensity: 0.84,
    tint: [1.1, 1.12, 1.33],
  },
  {
    hour: 5.5,
    sunColor: 0xff9a88,
    sunIntensity: 0.5,
    ambientSkyColor: 0x7674b4,
    ambientGroundColor: 0x443c48,
    ambientIntensity: 0.74,
    fogNear: 95,
    fogFar: 720,
    windowEmissiveIntensity: 0.68,
    tint: [1.13, 1.13, 1.28],
  },
  {
    hour: 5.8,
    sunColor: 0xff8f62,
    sunIntensity: 0.9,
    ambientSkyColor: 0x908fc6,
    ambientGroundColor: 0x5f4c4c,
    ambientIntensity: 0.8,
    fogNear: 100,
    fogFar: 760,
    windowEmissiveIntensity: 0.5,
    tint: [1.15, 1.14, 1.25],
  },
  {
    hour: 6.4,
    sunColor: 0xffbb80,
    sunIntensity: 1.75,
    ambientSkyColor: 0x92aad8,
    ambientGroundColor: 0x74604f,
    ambientIntensity: 0.83,
    fogNear: 110,
    fogFar: 820,
    windowEmissiveIntensity: 0.28,
    tint: [1.18, 1.15, 1.22],
  },
  {
    hour: 7.75,
    sunColor: 0xffe5bf,
    sunIntensity: 1.9,
    ambientSkyColor: 0x7ab4e6,
    ambientGroundColor: 0x786d5c,
    ambientIntensity: 0.86,
    fogNear: 120,
    fogFar: 880,
    windowEmissiveIntensity: 0.12,
    tint: [1.14, 1.155, 1.255],
  },
  {
    hour: 12.5,
    sunColor: 0xfff5e0,
    sunIntensity: 2.45,
    ambientSkyColor: 0x8cc3f2,
    ambientGroundColor: 0x8e826e,
    ambientIntensity: 0.96,
    fogNear: 150,
    fogFar: 1020,
    windowEmissiveIntensity: 0.03,
    tint: [1.14, 1.16, 1.253],
  },
  {
    hour: 16.25,
    sunColor: 0xffdfad,
    sunIntensity: 2.1,
    ambientSkyColor: 0x88b0de,
    ambientGroundColor: 0x826f5b,
    ambientIntensity: 0.88,
    fogNear: 125,
    fogFar: 900,
    windowEmissiveIntensity: 0.14,
    tint: [1.208, 1.159, 1.215],
  },
  {
    hour: 17.25,
    sunColor: 0xffc48a,
    sunIntensity: 2.1,
    ambientSkyColor: 0x8faad6,
    ambientGroundColor: 0x86705a,
    ambientIntensity: 0.86,
    fogNear: 125,
    fogFar: 900,
    windowEmissiveIntensity: 0.24,
    tint: [1.2, 1.157, 1.226],
  },
  {
    hour: 18.0,
    sunColor: 0xffb272,
    sunIntensity: 2.4,
    ambientSkyColor: 0x93a0cf,
    ambientGroundColor: 0x7d6050,
    ambientIntensity: 0.84,
    fogNear: 120,
    fogFar: 880,
    windowEmissiveIntensity: 0.46,
    tint: [1.195, 1.15, 1.23],
  },
  {
    hour: 18.45,
    sunColor: 0xffa16e,
    sunIntensity: 2.5,
    ambientSkyColor: 0x9a93c8,
    ambientGroundColor: 0x70504a,
    ambientIntensity: 0.82,
    fogNear: 115,
    fogFar: 860,
    windowEmissiveIntensity: 0.6,
    tint: [1.185, 1.14, 1.237],
  },
  {
    hour: 18.75,
    // Sunset. The light that follows comes from the glowing western sky.
    sunColor: 0xff8f69,
    sunIntensity: 1.35,
    ambientSkyColor: 0x9484c4,
    ambientGroundColor: 0x5f4650,
    ambientIntensity: 0.8,
    fogNear: 110,
    fogFar: 840,
    windowEmissiveIntensity: 0.7,
    tint: [1.17, 1.135, 1.25],
  },
  {
    hour: 19.0,
    sunColor: 0xff9b8c,
    sunIntensity: 0.62,
    ambientSkyColor: 0x7a70b6,
    ambientGroundColor: 0x443a4c,
    ambientIntensity: 0.74,
    fogNear: 100,
    fogFar: 780,
    windowEmissiveIntensity: 0.8,
    tint: [1.15, 1.13, 1.27],
  },
  {
    hour: 19.4,
    sunColor: 0xb08cc0,
    sunIntensity: 0.13,
    ambientSkyColor: 0x515aa0,
    ambientGroundColor: 0x363a52,
    ambientIntensity: 1.02,
    fogNear: 90,
    fogFar: 690,
    windowEmissiveIntensity: 0.9,
    tint: [1.12, 1.125, 1.32],
  },
  {
    hour: 20.5,
    sunColor: 0x7392cc,
    sunIntensity: 0.44,
    ambientSkyColor: 0x465b94,
    ambientGroundColor: 0x2c3246,
    ambientIntensity: 1.25,
    fogNear: 75,
    fogFar: 580,
    windowEmissiveIntensity: 0.96,
    tint: [1.08, 1.12, 1.37],
  },
  {
    hour: 24.0,
    sunColor: 0x6f8ec9,
    sunIntensity: 0.42,
    ambientSkyColor: 0x455a92,
    ambientGroundColor: 0x2c3246,
    ambientIntensity: 1.25,
    fogNear: 75,
    fogFar: 580,
    windowEmissiveIntensity: 0.96,
    tint: [1.08, 1.12, 1.37],
  },
];

const scratchColorA = new THREE.Color();
const scratchColorB = new THREE.Color();
const scratchDir = new THREE.Vector3();
const scratchSolar = new THREE.Vector3();
const scratchMoon = new THREE.Vector3();

const SUNRISE = 5.75, SUNSET = 18.75;

function lerpColorHex(hexA: number, hexB: number, t: number): number {
  scratchColorA.setHex(hexA);
  scratchColorB.setHex(hexB);
  scratchColorA.lerp(scratchColorB, t);
  return scratchColorA.getHex();
}

function lerpScalar(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Where the sun really is, below the sea as well as above it: up in the east (+X), across the south (+Z), down in the west (-X). */
function solarDirection(h: number, out: THREE.Vector3): THREE.Vector3 {
  const angle = (h - SUNRISE) / (SUNSET - SUNRISE) * Math.PI;
  return out.set(Math.cos(angle), Math.sin(angle) * 0.9, 0.34 * Math.sin(angle) + 0.14).normalize();
}

/** A gibbous moon that is already high in the south at dusk and goes down over the sea just before sunrise. */
function moonDirection(h: number, out: THREE.Vector3): THREE.Vector3 {
  const angle = ((h < 12 ? h + 24 : h) - 6.5) / 23 * Math.PI;
  return out.set(Math.cos(angle), Math.sin(angle) * 0.62, 0.72 * Math.sin(angle) + 0.05).normalize();
}

/**
 * What casts the shadows: the sun, then the glow it leaves on the horizon, then the moon.
 * The change from glow to moon happens while the light is at its faintest (19:24 and 05:06 in `KEYFRAMES`).
 */
function lightDirection(h: number, solar: THREE.Vector3, moon: THREE.Vector3, out: THREE.Vector3): void {
  if (h > 19.4 || h < 5.1) {
    out.copy(moon);
    out.y = Math.max(out.y, 0.24);
  } else {
    const smooth = THREE.MathUtils.smoothstep;
    const twilight = h > 12 ? smooth(h, SUNSET - 0.05, SUNSET + 0.3) : 1 - smooth(h, SUNRISE - 0.3, SUNRISE + 0.05);
    out.copy(solar);
    out.y = Math.max(out.y, 0.045 + 0.2 * twilight);
  }
  out.normalize();
}

/**
 * Computes Southern California lighting for any hour `[0, 24)`.
 */
export function computeTimeOfDayLighting(hour: number): TimeOfDayLighting {
  const h = ((hour % 24) + 24) % 24;

  let k0 = KEYFRAMES[0];
  let k1 = KEYFRAMES[KEYFRAMES.length - 1];
  for (let i = 0; i < KEYFRAMES.length - 1; i++) {
    if (h >= KEYFRAMES[i].hour && h <= KEYFRAMES[i + 1].hour) {
      k0 = KEYFRAMES[i];
      k1 = KEYFRAMES[i + 1];
      break;
    }
  }

  const span = Math.max(0.0001, k1.hour - k0.hour);
  const rawT = THREE.MathUtils.clamp((h - k0.hour) / span, 0, 1);
  const t = rawT * rawT * (3 - 2 * rawT);

  const solar = solarDirection(h, scratchSolar);
  const moon = moonDirection(h, scratchMoon);
  lightDirection(h, solar, moon, scratchDir);

  return {
    hour: h,
    sunDirection: [scratchDir.x, scratchDir.y, scratchDir.z],
    solarDirection: [solar.x, solar.y, solar.z],
    moonDirection: [moon.x, moon.y, moon.z],
    sunColor: lerpColorHex(k0.sunColor, k1.sunColor, t),
    sunIntensity: lerpScalar(k0.sunIntensity, k1.sunIntensity, t),
    ambientSkyColor: lerpColorHex(k0.ambientSkyColor, k1.ambientSkyColor, t),
    ambientGroundColor: lerpColorHex(k0.ambientGroundColor, k1.ambientGroundColor, t),
    ambientIntensity: lerpScalar(k0.ambientIntensity, k1.ambientIntensity, t),
    fogNear: lerpScalar(k0.fogNear, k1.fogNear, t),
    fogFar: lerpScalar(k0.fogFar, k1.fogFar, t),
    windowEmissiveIntensity: lerpScalar(
      k0.windowEmissiveIntensity,
      k1.windowEmissiveIntensity,
      t
    ),
    tint: [
      lerpScalar(k0.tint[0], k1.tint[0], t),
      lerpScalar(k0.tint[1], k1.tint[1], t),
      lerpScalar(k0.tint[2], k1.tint[2], t),
    ],
  };
}

/**
 * Manages the scene's directional sun/moon light (with player-centered texel-snapped
 * shadow frustum), hemisphere sky/ground bounce light, subtle ambient fill, and fog.
 */
export class LightingRig {
  public readonly sunLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly ambientLight: THREE.AmbientLight;
  public readonly fog: THREE.Fog;

  private readonly shadowExtent = 115;
  private readonly shadowMapSize = 2048;
  private readonly sunDistance = 190;
  private readonly sunVec = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    this.sunLight = new THREE.DirectionalLight(0xfff5e0, 2.2);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(this.shadowMapSize, this.shadowMapSize);
    this.sunLight.shadow.camera.left = -this.shadowExtent;
    this.sunLight.shadow.camera.right = this.shadowExtent;
    this.sunLight.shadow.camera.top = this.shadowExtent;
    this.sunLight.shadow.camera.bottom = -this.shadowExtent;
    this.sunLight.shadow.camera.near = 12;
    this.sunLight.shadow.camera.far = 430;
    if (handheld) {
      // Sixteen bits of depth are 6 mm over this distance, and take half the memory.
      const size = this.shadowMapSize;
      this.sunLight.shadow.map = new THREE.WebGLRenderTarget(size, size, {
        minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(size, size, THREE.UnsignedShortType),
      });
      this.sunLight.shadow.camera.updateProjectionMatrix();
    }
    this.sunLight.shadow.bias = -0.00045;
    this.sunLight.shadow.normalBias = 0.035;

    this.hemiLight = new THREE.HemisphereLight(0x8cc3f2, 0x8e826e, 0.9);
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.18);
    this.fog = new THREE.Fog(0xc2dff2, 140, 960);

    scene.add(this.sunLight);
    scene.add(this.sunLight.target);
    scene.add(this.hemiLight);
    scene.add(this.ambientLight);
    scene.fog = this.fog;
  }

  /**
   * Updates all scene lights and fog from the current `TimeOfDayLighting` state,
   * snapping the shadow frustum around `playerPos` to keep shadows crisp across the 1:1 campus.
   */
  public update(
    lighting: TimeOfDayLighting,
    playerPos: THREE.Vector3,
    shadowsEnabled = true,
    drawDistanceMeters = 900
  ): void {
    this.sunLight.color.setHex(lighting.sunColor);
    this.sunLight.intensity = lighting.sunIntensity;
    this.sunLight.castShadow = shadowsEnabled;

    // Snap shadow target to world-space shadow texel grid to prevent shadow swimming
    const texelSize = (this.shadowExtent * 2) / this.shadowMapSize;
    const snapX = Math.round(playerPos.x / texelSize) * texelSize;
    const snapY = Math.round(playerPos.y / texelSize) * texelSize;
    const snapZ = Math.round(playerPos.z / texelSize) * texelSize;

    this.sunLight.target.position.set(snapX, snapY, snapZ);
    this.sunVec.set(
      lighting.sunDirection[0],
      lighting.sunDirection[1],
      lighting.sunDirection[2]
    );
    this.sunLight.position
      .copy(this.sunLight.target.position)
      .addScaledVector(this.sunVec, this.sunDistance);
    this.sunLight.target.updateMatrixWorld();

    this.hemiLight.color.setHex(lighting.ambientSkyColor);
    this.hemiLight.groundColor.setHex(lighting.ambientGroundColor);
    this.hemiLight.intensity = lighting.ambientIntensity;

    // Keep subtle fill scaled gently with ambient intensity
    this.ambientLight.color.setHex(lighting.ambientSkyColor);
    this.ambientLight.intensity = lighting.ambientIntensity * 0.22;

    updateSky(lighting);
    sideFogColour(this.fog.color);
    // Sea air is seen through for miles: the haze stands back along the shore, out on the water and from high up.
    const coast = THREE.MathUtils.smoothstep(-playerPos.x, 950, 1300), height = THREE.MathUtils.smoothstep(playerPos.y, 60, 320);
    const open = 1 + 1.5 * Math.max(coast, height);
    const distRatio = THREE.MathUtils.clamp(drawDistanceMeters / 900, 0.45, 1.5) * open;
    this.fog.near = lighting.fogNear * distRatio;
    this.fog.far = Math.max(this.fog.near + 80, lighting.fogFar * distRatio);
  }

  public dispose(scene: THREE.Scene): void {
    this.sunLight.shadow.map?.dispose();
    scene.remove(this.sunLight);
    scene.remove(this.sunLight.target);
    scene.remove(this.hemiLight);
    scene.remove(this.ambientLight);
    if (scene.fog === this.fog) {
      scene.fog = null;
    }
  }
}
