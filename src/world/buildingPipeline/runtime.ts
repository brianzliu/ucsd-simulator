import { boardConcrete } from '../geiselMaterials';
import { makeSurfaceProcedural, SURFACE_TEXTURE_MEAN, type ProceduralSurfaceKind } from '../../engine/proceduralSurface';
import { createTritonFountain } from './tritonFountain';
import * as THREE from 'three';
import { getVehicleMaterialLibrary } from '../../engine/vehicleMaterials';
import type { UcsdTextureSet } from '../../engine/textures';
import type { BuildingSpec, ColliderBox } from '../../types/world';
import { geoToWorld } from '../projection';
import { sampleElevation } from '../terrain';
import { tagColliders, tagSource } from '../provenance';
import { catalog, recipeRegistry, validateRecipe, type BuildingRecipe } from './recipe';

const PROCEDURAL_RECIPE_SURFACES: Record<string, [ProceduralSurfaceKind, THREE.ColorRepresentation]> = {
  concrete: ['hard', SURFACE_TEXTURE_MEAN.sidewalkConcrete],
  'lawn-turf': ['lawn', SURFACE_TEXTURE_MEAN.campusGrass],
  'vggt-geisel-plaza': ['slabs', 0xb9b2a6],
};

export function recipeForBuilding(spec: BuildingSpec): BuildingRecipe | undefined {
  // The station landmark follows the rail and terrain profiles. The fixed-height recipe is
  // still available to the building authoring tools and would duplicate the live guideway.
  if (spec.landmarkKind === 'trolley_station') return undefined;
  const entry = Object.hasOwn(recipeRegistry, spec.id) ? recipeRegistry[spec.id] : undefined;
  return entry && validateRecipe(entry.recipe, spec);
}

export function buildRecipeParts(spec: BuildingSpec, recipe: BuildingRecipe, baseY: number, textures: UcsdTextureSet,
  sourceFile = 'buildingPipeline/recipes.json') {
  const source = `${sourceFile}#${spec.id}`;
  const root = new THREE.Group();
  root.name = `building_recipe_${spec.id}`;
  const origin = geoToWorld(spec.coord, recipe.yOrigin === 'world' ? 0 : baseY);
  root.position.set(origin.x, origin.y, origin.z);
  root.rotation.y = THREE.MathUtils.degToRad(spec.rotationDeg);
  const colliders: ColliderBox[] = [];
  const emissiveMaterials: THREE.MeshStandardMaterial[] = [];

  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitColumn = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
  const octRadius = 0.5 / Math.cos(Math.PI / 8);
  const unitOctagon = new THREE.CylinderGeometry(octRadius, octRadius, 1, 8);
  unitOctagon.rotateY(Math.PI / 8);

  type ShapeKind = 'box' | 'round' | 'octagon';
  const materials = new Map<string, THREE.MeshStandardMaterial>();
  // `parts` runs parallel to `set`: the recipe part id of each instance (provenance for picking).
  const batches = new Map<string, { set: THREE.Matrix4[]; parts: string[]; geometry: THREE.BufferGeometry; material: THREE.Material }>();

  function ledDisplayTexture(): THREE.CanvasTexture | null {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 2048;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#235778';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffcd00';
    for (let x = 256; x < canvas.width; x += 512) {
      ctx.font = 'bold 68px sans-serif';
      ctx.fillText('WELCOME', x, 92, 468);
      ctx.font = 'bold 90px sans-serif';
      ctx.fillText('HOME', x, 174, 468);
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    for (let y = 0; y < canvas.height; y += 4) ctx.fillRect(0, y, canvas.width, 1);
    for (let x = 0; x < canvas.width; x += 4) ctx.fillRect(x, 0, 1, canvas.height);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  function material(id: string) {
    const existing = materials.get(id);
    if (existing) return existing;
    if (id === 'vggt-geisel-concrete' || id === 'vggt-geisel-soffit') {
      const boards = boardConcrete(0xb9ae9b, id, 0.8);
      materials.set(id, boards);
      return boards;
    }
    const asset = catalog.materials[id];
    const texture = asset.texture && Object.hasOwn(textures, asset.texture)
      ? textures[asset.texture as keyof UcsdTextureSet] : null;
    const image = asset.image && typeof document !== 'undefined'
      ? new THREE.TextureLoader().load(`/textures/building-library/${asset.image}`) : null;
    if (image) {
      image.colorSpace = THREE.SRGBColorSpace;
      image.wrapS = THREE.RepeatWrapping;
      image.wrapT = THREE.RepeatWrapping;
    }
    const isLedDisplay = id === 'triton-led-display';
    const isGlass = id === 'glass' || id === 'bronze-glass' || id === 'curtain-glass' || id.endsWith('-glass');
    const isBronze = id === 'bronze-glass';
    const isMetal = id === 'aluminum' || id === 'steel-dark' || id === 'trolley-blue';
    const emissiveMap = isGlass
      ? (isBronze ? textures.darkBronzeGlassEmissive : textures.modernGlassCurtainEmissive)
      : isLedDisplay ? ledDisplayTexture() : null;
    const skyEnv = isGlass ? getVehicleMaterialLibrary().vehicleTextures.envMap : null;
    const result = new THREE.MeshStandardMaterial({
      color: asset.color,
      map: image || texture,
      ...(skyEnv ? { envMap: skyEnv, envMapIntensity: 1.25 } : {}),
      ...(emissiveMap
        ? {
            emissiveMap,
            emissive: new THREE.Color(isLedDisplay ? 0xffffff : isBronze ? 0xffe0a8 : 0xeaf4ff),
            emissiveIntensity: isLedDisplay ? 0.95 : 0.16,
          }
        : {}),
      roughness: isGlass ? 0.14 : isMetal ? 0.36 : 0.86,
      metalness: isGlass ? 0.42 : id === 'steel-dark' ? 0.65 : isMetal ? 0.28 : 0.02,
      ...(id === 'curtain-glass' ? { transparent: true, opacity: 0.86 } : {}),
    });
    result.name = id;
    // Paving and turf use world-space procedural shading; a tiled bitmap reads as a grid across decks.
    const procedural = PROCEDURAL_RECIPE_SURFACES[id];
    if (procedural) makeSurfaceProcedural(result, procedural[0], procedural[1]);
    if (emissiveMap && !isLedDisplay) emissiveMaterials.push(result);
    materials.set(id, result);
    return result;
  }

  function worldPoint(x: number, y: number, z: number) {
    return new THREE.Vector3(x, y, z).applyAxisAngle(UP, root.rotation.y).add(root.position);
  }

  let partColliders = 0;
  let previousPart = '';
  for (const part of recipe.parts) {
    // Provenance for colliders added by the previous part (the loop body has early `continue`s).
    tagColliders(colliders, `${source}/${previousPart}`, partColliders);
    partColliders = colliders.length;
    previousPart = part.id;
    const asset = catalog.parts[part.asset];
    const yaw = THREE.MathUtils.degToRad(part.yaw ?? 0);
    const pitch = THREE.MathUtils.degToRad(part.pitch ?? 0);
    const roll = THREE.MathUtils.degToRad(part.roll ?? 0);
    const [width, height, depth] = part.size;
    const surface = part.material ?? asset.material;
    const anchor = new THREE.Vector3(...(part.position ?? part.from ?? [0, 0, 0]));
    const angle = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ'));

    if (part.from && part.to && (asset.kind === 'box' || asset.kind === 'column')) {
      const pFrom = new THREE.Vector3(...part.from);
      const pTo = new THREE.Vector3(...part.to);
      const span = pTo.clone().sub(pFrom);
      const len = span.length();
      if (len >= 1e-4) {
        const upAxis = span.divideScalar(len);
        const mid = pFrom.clone().add(pTo).multiplyScalar(0.5);
        let q: THREE.Quaternion;
        const horiz = Math.hypot(upAxis.x, upAxis.z);
        if (horiz < 1e-3) {
          q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0, 'YXZ'));
        } else {
          const forwardHint = new THREE.Vector3(upAxis.x, 0, upAxis.z).normalize();
          const right = new THREE.Vector3().crossVectors(UP, forwardHint).normalize();
          const forward = new THREE.Vector3().crossVectors(right, upAxis).normalize();
          const basis = new THREE.Matrix4().makeBasis(right, upAxis, forward);
          q = new THREE.Quaternion().setFromRotationMatrix(basis);
        }
        const shape: ShapeKind = asset.kind === 'column' ? 'round' : 'box';
        const key = `${surface}:${shape}`;
        let batch = batches.get(key);
        if (!batch) {
          const geometry = shape === 'round' ? unitColumn : unitBox;
          batch = { set: [], parts: [], geometry, material: material(surface) };
          batches.set(key, batch);
        }
        batch.set.push(new THREE.Matrix4().compose(mid, q, new THREE.Vector3(width, len, depth)));
        batch.parts.push(part.id);
        if (asset.collision !== 'none') {
          const euler = new THREE.Euler().setFromQuaternion(q, 'YXZ');
          const segs = horiz > 1.5 && len > 4.0 ? 3 : 1;
          for (let si = 0; si < segs; si++) {
            const t = (si + 0.5) / segs;
            const pt = pFrom.clone().lerp(pTo, t);
            const world = worldPoint(pt.x, pt.y, pt.z);
            const segRise = Math.abs(pTo.y - pFrom.y) / segs;
            const segRun = horiz / segs;
            colliders.push({
              id: segs === 1 ? `${spec.id}_recipe_${part.id}` : `${spec.id}_recipe_${part.id}_${si}`,
              cx: world.x,
              cy: world.y,
              cz: world.z,
              rotY: euler.y + root.rotation.y,
              halfW: width / 2,
              halfH: Math.max(depth, segRise + depth * 0.4) * 0.5,
              halfD: Math.max(depth, segRun + depth * 0.4) * 0.5,
              walkableTop: asset.collision === 'walkable',
              tag: spec.id,
            });
          }
        }
      }
      continue;
    }

    function piece(
      id: string,
      matId: string,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      collision = asset.collision,
      shape: ShapeKind = 'box',
      visible = true,
      extraQuat?: THREE.Quaternion
    ) {
      if (w <= 0 || h <= 0 || d <= 0) return;
      const p = new THREE.Vector3(x, y, z).applyQuaternion(angle).add(anchor);
      const q = extraQuat ? angle.clone().multiply(extraQuat) : angle;
      const key = `${matId}:${shape}`;
      if (visible) {
        let batch = batches.get(key);
        if (!batch) {
          const geometry = shape === 'round' ? unitColumn : shape === 'octagon' ? unitOctagon : unitBox;
          batch = { set: [], parts: [], geometry, material: material(matId) };
          batches.set(key, batch);
        }
        batch.set.push(new THREE.Matrix4().compose(p, q, new THREE.Vector3(w, h, d)));
        batch.parts.push(part.id);
      }
      if (collision !== 'none') {
        const world = worldPoint(p.x, p.y, p.z);
        const euler = new THREE.Euler().setFromQuaternion(q, 'YXZ');
        if (shape === 'octagon') {
          const s = 0.41421356;
          // Two bands through the centre plus one box per chamfered corner. Each corner box lies on
          // the chamfer edge and reaches inward to the band corner, so for a stretched octagon
          // (w != d) the collision stays inside the visible outline instead of overhanging it.
          const octBoxes: Array<{ hw: number; hd: number; rot: number; ox: number; oz: number }> = [
            { hw: w * 0.5, hd: d * s * 0.5, rot: 0, ox: 0, oz: 0 },
            { hw: w * s * 0.5, hd: d * 0.5, rot: 0, ox: 0, oz: 0 },
          ];
          const chamfer = Math.hypot(w, d) * (1 - s) / 2;
          const inset = w * d * (1 - s) / 2 / Math.hypot(w, d);
          for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
            const ux = d * sx / Math.hypot(w, d), uz = w * sz / Math.hypot(w, d);
            octBoxes.push({
              hw: chamfer / 2, hd: inset / 2, rot: Math.atan2(sx * sz * d, w),
              ox: sx * w * (1 + s) / 4 - ux * inset / 2, oz: sz * d * (1 + s) / 4 - uz * inset / 2,
            });
          }
          const yaw = euler.y + root.rotation.y;
          for (const [bi, ob] of octBoxes.entries()) {
            colliders.push({
              id: `${spec.id}_recipe_${part.id}${id}_o${bi}`,
              cx: world.x + ob.ox * Math.cos(yaw) + ob.oz * Math.sin(yaw),
              cy: world.y,
              cz: world.z - ob.ox * Math.sin(yaw) + ob.oz * Math.cos(yaw),
              rotY: yaw + ob.rot,
              halfW: ob.hw,
              halfH: h / 2,
              halfD: ob.hd,
              walkableTop: collision === 'walkable',
              tag: spec.id,
            });
          }
        } else {
          const cPitch = Math.abs(euler.x);
          const halfH = cPitch > 0.05 ? Math.max(h, Math.abs(Math.sin(cPitch)) * d) * 0.5 : h * 0.5;
          const halfD = cPitch > 0.05 ? Math.max(0.4, Math.abs(Math.cos(cPitch)) * d + Math.abs(Math.sin(cPitch)) * h) * 0.5 : d * 0.5;
          colliders.push({
            id: `${spec.id}_recipe_${part.id}${id}`, cx: world.x, cy: world.y, cz: world.z,
            rotY: euler.y + root.rotation.y, halfW: w / 2, halfH, halfD,
            walkableTop: collision === 'walkable', tag: spec.id,
          });
        }
      }
    }

    if (asset.kind === 'led-wrap') {
      const screen = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 64, 1, true), material(surface));
      screen.name = part.id;
      screen.position.set(0, height / 2, 0).applyQuaternion(angle).add(anchor);
      screen.quaternion.copy(angle);
      screen.scale.set(width, height, depth);
      root.add(tagSource(screen, `${source}/${part.id}`));
    } else if (asset.kind === 'triton-fountain') {
      const fountain = createTritonFountain();
      fountain.name = part.id;
      fountain.position.copy(anchor);
      fountain.quaternion.copy(angle);
      fountain.scale.set(width / 4.16, height / 2.88, depth / 4.16);
      root.add(tagSource(fountain, `${source}/${part.id}`));
    } else if (asset.kind === 'box' || asset.kind === 'column' || asset.kind === 'octagon') {
      const shape: ShapeKind = asset.kind === 'column' ? 'round' : asset.kind === 'octagon' ? 'octagon' : 'box';
      const centerY = (asset.collision === 'walkable' ? -1 : 1) * height / 2;
      piece('', surface, 0, centerY, 0, width, height, depth, asset.collision, shape);
    } else if (asset.kind === 'ramp') {
      const slopeLen = Math.hypot(depth, height);
      const slopePitch = -Math.atan2(height, depth);
      const deckThick = 0.55;
      const rampQuat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), slopePitch);
      piece('', surface, 0, height * 0.5 - deckThick * 0.45, 0, width, deckThick, slopeLen, 'none', 'box', true, rampQuat);
      const segs = Math.max(4, Math.min(12, Math.ceil(depth / 2.8)));
      const segRun = depth / segs;
      for (let i = 0; i < segs; i++) {
        const t = (i + 0.5) / segs;
        const topY = t * height;
        const segZ = -depth * 0.5 + t * depth;
        const segH = Math.max(0.55, topY);
        piece(`_ramp_${i}`, surface, 0, topY - segH * 0.5, segZ, width, segH, segRun + 0.08, 'walkable', 'box', false);
      }
    } else if (asset.kind === 'stairs') {
      const steps = Math.ceil(height / 0.18);
      const run = depth / steps;
      for (let i = 0; i < steps; i++) {
        const rise = (i + 1) * height / steps;
        piece(`_step_${i}`, surface, 0, rise / 2, -depth / 2 + (i + 0.5) * run, width, rise, run);
      }
    } else {
      piece('_deck', surface, 0, -height / 2, 0, width, height, depth);
      piece('_fascia', surface, 0, -height / 2, depth / 2, width, height, 0.11, 'none');
      const rails = part.rails ?? ['front', 'start', 'end'];
      const frontSegments: [number, number][] = [];
      let edge = -width / 2;
      for (const [start, end] of [...(part.frontOpenings ?? [])].sort((a, b) => a[0] - b[0])) {
        if (start > edge) frontSegments.push([edge, start]);
        edge = Math.max(end, edge);
      }
      if (edge < width / 2) frontSegments.push([edge, width / 2]);
      if (rails.includes('front')) {
        for (const [i, [a, b]] of frontSegments.entries()) {
          piece(`_front_${i}`, 'aluminum', (a + b) / 2, 0.52, depth / 2, b - a, 1.04, 0.065, 'solid', 'box', false);
          piece('', 'aluminum', (a + b) / 2, 1.02, depth / 2, b - a, 0.06, 0.06, 'none');
          piece('', 'aluminum', (a + b) / 2, 0.45, depth / 2, b - a, 0.045, 0.045, 'none');
          const posts = Math.ceil((b - a) / 1.3);
          for (let i = 0; i <= posts; i++) {
            piece('', 'aluminum', a + i * (b - a) / posts, 0.5, depth / 2, 0.055, 1, 0.055, 'none');
          }
        }
      }
      for (const [edgeName, direction] of [['start', -1], ['end', 1]] as const) {
        if (!rails.includes(edgeName)) continue;
        piece(`_${edgeName}`, 'aluminum', direction * width / 2, 0.52, 0, 0.065, 1.04, depth, 'solid', 'box', false);
        piece('', 'aluminum', direction * width / 2, 1.02, 0, 0.06, 0.06, depth, 'none');
        piece('', 'aluminum', direction * width / 2, 0.5, -depth / 2, 0.055, 1, 0.055, 'none');
      }
      if (part.supports) {
        const columns = Math.max(1, Math.floor(width / 5));
        for (let i = 0; i < columns; i++) {
          const x = -width / 2 + (i + 0.5) * width / columns;
          const z = depth / 2 - 0.28;
          if ((part.frontOpenings ?? []).some(([a, b]) => x >= a && x <= b)) continue;
          const p = new THREE.Vector3(x, 0, z).applyQuaternion(angle).add(anchor);
          const world = worldPoint(p.x, p.y, p.z);
          const bottom = sampleElevation(world.x, world.z) - world.y;
          const columnHeight = -height - bottom;
          piece(`_pier_${i}`, surface, x, bottom + columnHeight / 2, z, 0.28, columnHeight, 0.28, 'solid');
        }
      }
    }
  }

  tagColliders(colliders, `${source}/${previousPart}`, partColliders);
  for (const { set, parts, geometry, material: mat } of batches.values()) {
    // geiselEntrance.ts draws the court glass. The recipe part keeps its collider and grades the ground.
    if (set.length === 0 || mat.name === 'geisel-court-glass') continue;
    const mesh = new THREE.InstancedMesh(geometry, mat, set.length);
    mesh.userData.source = source;
    mesh.userData.instanceSources = parts;
    set.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  const usedGeos = new Set([...batches.values()].map((b) => b.geometry));
  if (!usedGeos.has(unitColumn)) unitColumn.dispose();
  if (!usedGeos.has(unitBox)) unitBox.dispose();
  if (!usedGeos.has(unitOctagon)) unitOctagon.dispose();
  return { group: root, colliders, emissiveMaterials };
}

const UP = new THREE.Vector3(0, 1, 0);
