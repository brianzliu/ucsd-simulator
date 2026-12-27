import * as THREE from 'three';
import {
  BlendFunction,
  BloomEffect,
  EffectAttribute,
  EffectComposer,
  EffectPass,
  RenderPass,
  SMAAEffect,
  SMAAPreset,
  ToneMappingEffect,
  ToneMappingMode,
} from 'postprocessing';
import type { GraphicsSettings, TimeOfDayLighting } from '../types/engine';
import { ColourGrade } from './colourGrade';
import { handheld } from './device';
import { drawn, pixelRatio } from './quality';

const DEFAULT_SETTINGS: GraphicsSettings = {
  shadowsEnabled: true,
  drawDistanceMeters: 950,
  timeScale: 1.0,
};

/** The nearest a slow machine brings the haze, as a share of the chosen view distance. */
const NEAREST_VIEW = 0.55;
/** Seconds of smooth play before the view opens up again. Doubles each time that turns out to be too much. */
const REOPEN_SECONDS = 6;
const MAX_GAME_PIXELS = 1920 * 1080;

/** Finds edges by colour. The library asks for the depth of the scene all the same, which costs two more full-size buffers. */
class ColourSmoothing extends SMAAEffect {
  constructor(options: ConstructorParameters<typeof SMAAEffect>[0]) {
    super(options);
    this.setAttributes(EffectAttribute.CONVOLUTION);
  }
}

/** Draws the scene: smoothing, bloom, tone mapping and the colour grade, with a view distance the machine can hold. */
export class CampusRenderer {
  public readonly webglRenderer: THREE.WebGLRenderer;
  public readonly domElement: HTMLCanvasElement;
  public readonly composer: EffectComposer;
  private readonly grade = new ColourGrade();
  public readonly bloomEffect: BloomEffect;

  private readonly renderPass: RenderPass;
  private readonly effectPass: EffectPass;
  private readonly smoothing: SMAAEffect;
  private readonly toneMappingEffect: ToneMappingEffect;
  private readonly ownsCanvas: boolean;
  private jacobsReflection?: THREE.WebGLCubeRenderTarget;
  private triedJacobsReflection = false;

  private settings: GraphicsSettings;
  private adaptiveQuality = false;
  /** Share of the chosen view distance the machine keeps up with, and the share shown while the haze moves there. */
  private viewGoal = 1;
  private viewShare = 1;
  private reopenAfter = REOPEN_SECONDS;
  private reopened = false;
  private frameSeconds = 0;
  private framesMeasured = 0;
  private fastSeconds = 0;
  private shadowSeconds = 0;
  private width = 1280;
  private height = 720;

  constructor(
    containerOrCanvas: HTMLElement | HTMLCanvasElement,
    scene: THREE.Scene,
    camera: THREE.Camera,
    initialSettings?: Partial<GraphicsSettings>
  ) {
    this.settings = { ...DEFAULT_SETTINGS, ...initialSettings };

    const isCanvas = containerOrCanvas instanceof HTMLCanvasElement;
    this.ownsCanvas = !isCanvas;

    this.webglRenderer = new THREE.WebGLRenderer({
      canvas: isCanvas ? containerOrCanvas : undefined,
      // The scene is smoothed before the final pass. Only draft reviews draw straight to the canvas.
      antialias: new URLSearchParams(window.location.search).has('buildingDraft'),
      // Everything is drawn into the composer's buffers first, which have their own depth.
      depth: !handheld,
      powerPreference: 'high-performance',
      stencil: false,
    });

    this.domElement = this.webglRenderer.domElement;
    if (!isCanvas) {
      this.domElement.style.display = 'block';
      this.domElement.style.width = '100%';
      this.domElement.style.height = '100%';
      containerOrCanvas.appendChild(this.domElement);
    }

    this.webglRenderer.outputColorSpace = THREE.SRGBColorSpace;
    this.webglRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.webglRenderer.toneMappingExposure = 1.04;
    this.webglRenderer.shadowMap.enabled = this.settings.shadowsEnabled;
    this.webglRenderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.composer = new EffectComposer(this.webglRenderer, {
      frameBufferType: THREE.HalfFloatType,
      multisampling: 0,
    });

    this.renderPass = new RenderPass(scene, camera);
    this.bloomEffect = new BloomEffect({
      blendFunction: BlendFunction.SCREEN,
      mipmapBlur: true,
      // A narrow threshold draws its own edge across the bright sky round a setting sun.
      luminanceThreshold: 0.84,
      luminanceSmoothing: 0.95,
      intensity: 0.55,
      radius: 0.68,
    });
    this.toneMappingEffect = new ToneMappingEffect({
      mode: ToneMappingMode.ACES_FILMIC,
    });
    this.smoothing = new ColourSmoothing({ preset: SMAAPreset.MEDIUM });
    // The glow is blurred anyway, and at full size its source takes as much memory as the picture itself.
    if (handheld) this.bloomEffect.luminancePass.resolution.scale = 0.5;

    this.effectPass = new EffectPass(
      camera,
      // Smooths the stair-steps on distant roofs, wires and windows.
      this.smoothing,
      this.bloomEffect,
      this.toneMappingEffect,
      this.grade
    );

    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.effectPass);

    const rect = containerOrCanvas.getBoundingClientRect();
    const initialW = rect.width > 0 ? rect.width : window.innerWidth;
    const initialH = rect.height > 0 ? rect.height : window.innerHeight;
    this.applySettings();
    this.setSize(initialW, initialH);
  }

  public setTimeOfDayLighting(lighting: TimeOfDayLighting): void {
    this.grade.setTint(lighting.tint);
  }

  public captureJacobsReflection(scene: THREE.Scene): void {
    if (this.triedJacobsReflection) return;
    this.triedJacobsReflection = true;
    const jacobs = scene.getObjectByName('survey_mesh_jacobs_hall');
    if (!jacobs) return;
    const glass = new Set<THREE.MeshStandardMaterial>();
    jacobs.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      for (const mat of Array.isArray(child.material) ? child.material : [child.material]) {
        if (mat instanceof THREE.MeshStandardMaterial && mat.name === 'Curtain wall glass') glass.add(mat);
      }
    });
    if (!glass.size) return;

    // One low-resolution site probe includes the surrounding wings, trees
    // and Fallen Star. Use the same probe for all panes on the elevation.
    const target = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType });
    const probe = new THREE.CubeCamera(0.4, 300, target);
    probe.position.copy(jacobs.localToWorld(new THREE.Vector3(-24, 23.2, 5.5)));
    for (const material of glass) material.visible = false;
    // The picture ends after 300 m, short of the sky. The dome is drawn at any distance, so it has to be left out.
    const sky = scene.getObjectByName('SkyDome');
    if (sky) sky.visible = false;
    try {
      probe.update(this.webglRenderer, scene);
    } catch (error) {
      target.dispose();
      console.warn('Jacobs Hall reflection probe unavailable.', error);
      return;
    } finally {
      for (const material of glass) material.visible = true;
      if (sky) sky.visible = true;
    }
    for (const material of glass) {
      material.envMap = target.texture;
      material.envMapIntensity = 1.85;
      material.needsUpdate = true;
    }
    this.jacobsReflection = target;
  }

  /** Sends a geometry to the graphics card now, by drawing it into a single pixel, instead of when it is first seen. */
  public readonly upload = (item: THREE.BufferGeometry | THREE.Texture): void => {
    if (item instanceof THREE.Texture) { this.webglRenderer.initTexture(item); return; }
    const geometry = item;
    this.uploadMesh ??= new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    this.uploadMesh.frustumCulled = false;
    this.uploadMesh.geometry = geometry;
    this.uploadTarget ??= new THREE.WebGLRenderTarget(1, 1);
    this.webglRenderer.setRenderTarget(this.uploadTarget);
    this.webglRenderer.render(this.uploadMesh, this.uploadCamera);
    this.webglRenderer.setRenderTarget(null);
  };
  private uploadMesh?: THREE.Mesh;
  private uploadTarget?: THREE.WebGLRenderTarget;
  private readonly uploadCamera = new THREE.PerspectiveCamera();

  public renderNeutral(scene: THREE.Scene, camera: THREE.Camera): void {
    this.webglRenderer.setRenderTarget(null);
    this.webglRenderer.render(scene, camera);
  }

  /** Starts holding the frame rate by drawing less far, and follows the chosen quality level. */
  public enableAdaptiveQuality(): void {
    this.adaptiveQuality = true;
    this.applyQuality();
    this.webglRenderer.shadowMap.autoUpdate = false;
    this.webglRenderer.shadowMap.needsUpdate = true;
  }

  /** Call after `setQuality`. */
  public applyQuality(): void {
    this.viewGoal = 1;
    this.reopenAfter = REOPEN_SECONDS;
    this.reopened = false;
    this.setSize(this.width, this.height);
  }

  /** Metres to set the haze for. */
  public viewMeters(): number {
    return this.adaptiveQuality ? drawn.quality.viewMeters * this.viewShare : this.settings.drawDistanceMeters;
  }

  public updateAdaptiveQuality(frameTime: number): void {
    // Ignore browser-tab stalls and benchmark steady gameplay, including GPU wait.
    if (!this.adaptiveQuality || document.hidden || frameTime <= 0 || frameTime > 1) {
      this.frameSeconds = this.framesMeasured = this.fastSeconds = 0;
      return;
    }

    this.frameSeconds += frameTime;
    this.framesMeasured++;
    if (this.frameSeconds < 1) return;

    const average = this.frameSeconds / this.framesMeasured;
    this.fastSeconds = average < 0.018 ? this.fastSeconds + this.frameSeconds : 0;
    this.frameSeconds = this.framesMeasured = 0;
    if (average > 0.022 && this.viewGoal > NEAREST_VIEW) {
      this.viewGoal = Math.max(NEAREST_VIEW, this.viewGoal * 0.85);
      if (this.reopened) this.reopenAfter = Math.min(this.reopenAfter * 2, 120);
      this.reopened = false;
    } else if (this.fastSeconds >= this.reopenAfter && this.viewGoal < 1) {
      this.viewGoal = Math.min(1, this.viewGoal * 1.15);
      this.reopened = true;
      this.fastSeconds = 0;
    }
  }

  public render(dt: number): void {
    this.viewShare += (this.viewGoal - this.viewShare) * (1 - Math.exp(-dt * 0.8));
    if (this.adaptiveQuality && this.settings.shadowsEnabled) {
      // Reuse the last shadow map between updates. The color pass still runs every frame.
      this.shadowSeconds += dt;
      if (this.shadowSeconds >= 1 / drawn.quality.shadowsPerSecond) {
        this.webglRenderer.shadowMap.needsUpdate = true;
        this.shadowSeconds = 0;
      }
    }
    this.composer.render(dt);
  }

  public setSize(w: number, h: number): void {
    this.width = Math.max(1, Math.floor(w));
    this.height = Math.max(1, Math.floor(h));
    const deviceDpr = window.devicePixelRatio || 1;
    const baseDpr = this.adaptiveQuality
      ? Math.min(deviceDpr, pixelRatio(), Math.sqrt(MAX_GAME_PIXELS / (this.width * this.height)))
      : Math.min(deviceDpr, 2);

    this.webglRenderer.setPixelRatio(Math.max(0.3, baseDpr));
    this.composer.setSize(this.width, this.height, false);
  }

  public setSettings(partial: Partial<GraphicsSettings>): void {
    this.settings = { ...this.settings, ...partial };
    if (partial.shadowsEnabled) this.webglRenderer.shadowMap.needsUpdate = true;
    this.applySettings();
    this.setSize(this.width, this.height);
  }

  public getSettings(): GraphicsSettings {
    return { ...this.settings };
  }

  public setScene(scene: THREE.Scene): void {
    this.composer.setMainScene(scene);
  }

  public setCamera(camera: THREE.Camera): void {
    this.composer.setMainCamera(camera);
  }

  private applySettings(): void {
    this.webglRenderer.shadowMap.enabled = this.settings.shadowsEnabled;
  }

  public dispose(): void {
    this.jacobsReflection?.dispose();
    this.composer.dispose();
    this.webglRenderer.dispose();
    if (this.ownsCanvas && this.domElement.parentElement) {
      this.domElement.parentElement.removeChild(this.domElement);
    }
  }
}
