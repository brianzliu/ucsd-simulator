import { makeSurfaceProcedural, SURFACE_TEXTURE_MEAN } from '../engine/proceduralSurface';
import * as THREE from 'three';
import type {
  BuildingSpec,
  ColliderBox,
  StuartArtworkSpec,
} from '../types/world';
import type { UcsdTextureSet } from '../engine/textures';
import { getVehicleMaterialLibrary } from '../engine/vehicleMaterials';
import { geoToWorld } from './projection';
import { buildTrolleyStation } from './trolleyStation';
import { sampleElevation } from './terrain';
import { JACOBS_TOWER_RING, JACOBS_WING_HEIGHT, JACOBS_WING_RING } from './jacobsHallSurvey';

export interface LandmarkBuildResult {
  group: THREE.Group;
  colliders: ColliderBox[];
  emissiveMaterials: THREE.MeshStandardMaterial[];
  animatedCallbacks: Array<(t: number) => void>;
}

const UP_AXIS = new THREE.Vector3(0, 1, 0);

function cloneTex(tex: THREE.CanvasTexture, rx: number, ry: number): THREE.CanvasTexture {
  const cloned = tex.clone();
  cloned.repeat.set(rx, ry);
  cloned.needsUpdate = true;
  return cloned;
}

function makeConcreteMat(
  textures: UcsdTextureSet,
  rx = 3,
  ry = 2,
  tint = 0xd8d3c9,
  surface = textures.boardFormedConcrete
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: cloneTex(surface, rx, ry),
    color: tint,
    roughness: 0.88,
    metalness: 0.04,
  });
}

function makeStuccoMat(
  textures: UcsdTextureSet,
  rx = 3,
  ry = 2,
  tint = 0xe3d6bf
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: cloneTex(textures.tanStucco, rx, ry),
    color: tint,
    roughness: 0.9,
    metalness: 0.02,
  });
}

function makeBronzeGlassMat(
  textures: UcsdTextureSet,
  rx = 6,
  ry = 1,
  emissiveList: THREE.MeshStandardMaterial[]
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    map: cloneTex(textures.darkBronzeGlass, rx, ry),
    emissiveMap: cloneTex(textures.darkBronzeGlassEmissive, rx, ry),
    emissive: new THREE.Color(0xffd28a),
    emissiveIntensity: 0.05,
    roughness: 0.16,
    metalness: 0.55,
  });
  emissiveList.push(mat);
  return mat;
}

function makeCurtainGlassMat(
  textures: UcsdTextureSet,
  rx = 4,
  ry = 2,
  emissiveList: THREE.MeshStandardMaterial[]
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    map: cloneTex(textures.modernGlassCurtain, rx, ry),
    emissiveMap: cloneTex(textures.modernGlassCurtainEmissive, rx, ry),
    emissive: new THREE.Color(0xffe1aa),
    emissiveIntensity: 0.05,
    roughness: 0.14,
    metalness: 0.52,
  });
  emissiveList.push(mat);
  return mat;
}

function enableShadows(obj: THREE.Object3D, cast = true, receive = true): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

/** Transforms building-local (lx, ly, lz) into world-space coordinates given building center & rotY */
function localToWorld(
  cx: number,
  cy: number,
  cz: number,
  rotY: number,
  lx: number,
  ly: number,
  lz: number
): THREE.Vector3 {
  return new THREE.Vector3(lx, ly, lz)
    .applyAxisAngle(UP_AXIS, rotY)
    .add(new THREE.Vector3(cx, cy, cz));
}

function pushLocalCollider(
  colliders: ColliderBox[],
  id: string,
  originX: number,
  originY: number,
  originZ: number,
  originRotY: number,
  lx: number,
  ly: number,
  lz: number,
  halfW: number,
  halfH: number,
  halfD: number,
  localRotY: number,
  walkableTop: boolean,
  rampSlopeZ?: number,
  tag?: string
): void {
  const wp = localToWorld(originX, originY, originZ, originRotY, lx, ly, lz);
  colliders.push({
    id,
    cx: wp.x,
    cy: wp.y,
    cz: wp.z,
    halfW,
    halfH,
    halfD,
    rotY: originRotY + localRotY,
    walkableTop,
    rampSlopeZ,
    tag,
  });
}

/**
 * Adds a segmented walkable ramp collider along local Z (or rotated by localRotY)
 * so both broadphase Y-bounds and rampSlopeZ slopes work seamlessly.
 */
function addSegmentedRampColliders(
  colliders: ColliderBox[],
  prefix: string,
  ox: number,
  oy: number,
  oz: number,
  oRotY: number,
  lxStart: number,
  lzStart: number,
  lxEnd: number,
  lzEnd: number,
  yStart: number,
  yEnd: number,
  width: number,
  segments = 6,
  tag = 'ramp'
): void {
  const dx = lxEnd - lxStart;
  const dz = lzEnd - lzStart;
  const run = Math.hypot(dx, dz);
  const rise = yEnd - yStart;
  // Local +Z points from start -> end
  const dirAngle = Math.atan2(dx, dz);
  const slope = rise / run;
  const segLen = run / segments;
  const segRise = rise / segments;

  for (let i = 0; i < segments; i++) {
    const t = (i + 0.5) / segments;
    const lx = lxStart + dx * t;
    const lz = lzStart + dz * t;
    const midY = yStart + rise * t;
    const halfH = Math.max(0.35, Math.abs(segRise) * 0.55 + 0.25);

    pushLocalCollider(
      colliders,
      `${prefix}_seg_${i}`,
      ox,
      oy,
      oz,
      oRotY,
      lx,
      midY,
      lz,
      width * 0.5,
      halfH,
      segLen * 0.5 + 0.1,
      dirAngle,
      true,
      slope,
      tag
    );
  }
}

/** Builds an octagonal chamfered-square 2D shape matching Geisel Library's floor plate */
function createGeiselOctagonShape(span: number, chamferRatio = 0.22): THREE.Shape {
  const h = span * 0.5;
  const c = span * chamferRatio;
  const s = new THREE.Shape();
  s.moveTo(-h + c, -h);
  s.lineTo(h - c, -h);
  s.lineTo(h, -h + c);
  s.lineTo(h, h - c);
  s.lineTo(h - c, h);
  s.lineTo(-h + c, h);
  s.lineTo(-h, h - c);
  s.lineTo(-h, -h + c);
  s.closePath();
  return s;
}

function makeOctagonTierMesh(
  span: number,
  height: number,
  material: THREE.Material
): THREE.Mesh {
  const shape = createGeiselOctagonShape(span);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: false,
    curveSegments: 1,
  });
  geo.rotateX(-Math.PI / 2);
  // Normalize UVs smoothly around perimeter for continuous glass/concrete bands
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const u = (px + pz) / (span * 0.65);
    const v = py / Math.max(0.1, height);
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  return new THREE.Mesh(geo, material);
}

/**
 * 1:1 Scale Geisel Library (35m tall, ~61m widest upper tier):
 * - Ground plaza apron + 2-story lower concrete/glass pedestal
 * - Monumental concrete staircases & wide architectural ramps up to the 3rd-floor Forum (y = +6.5m)
 * - 16 massive angled reinforced-concrete bents splaying outward at ~45 deg
 * - 6 stepped inverted-ziggurat cantilevered upper tiers (Floors 4–8)
 */
export function buildGeiselLibrary(
  spec: BuildingSpec,
  baseY: number,
  textures: UcsdTextureSet
): LandmarkBuildResult {
  const group = new THREE.Group();
  group.name = `landmark_${spec.id}`;
  const wp = geoToWorld(spec.coord, baseY);
  const rotY = THREE.MathUtils.degToRad(spec.rotationDeg);
  group.position.set(wp.x, baseY, wp.z);
  group.rotation.y = rotY;

  const colliders: ColliderBox[] = [];
  const emissiveMaterials: THREE.MeshStandardMaterial[] = [];

  const concreteMat = makeConcreteMat(textures, 4, 2, 0xffffff, textures.geiselConcrete);
  concreteMat.bumpMap = concreteMat.map;
  concreteMat.bumpScale = 0.025;
  const darkConcreteMat = makeConcreteMat(textures, 3, 2, 0x9b958b);
  const plazaMat = makeSurfaceProcedural(new THREE.MeshStandardMaterial({
    color: 0xd5cfc4,
    roughness: 0.88,
  }), 'hard', SURFACE_TEXTURE_MEAN.sidewalkConcrete);
  const glassBandMat = makeBronzeGlassMat(textures, 10, 1, emissiveMaterials);
  glassBandMat.color.setHex(0xc2d9ee);
  glassBandMat.metalness = 0.28;
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x3b3834,
    roughness: 0.45,
    metalness: 0.65,
  });

  // 1. Expansive ground plaza apron
  const plazaMesh = new THREE.Mesh(new THREE.BoxGeometry(98, 0.5, 98), plazaMat);
  plazaMesh.position.set(0, -0.2, 0);
  group.add(plazaMesh);

  // 2. Lower 2-story concrete/glass pedestal core (34m x 34m, y = 0 .. 6.5m)
  // Leaves [0,0,31] and [31,0,0] entry portals unobstructed on ground plaza!
  const pedestalCore = new THREE.Mesh(new THREE.BoxGeometry(34, 6.6, 34), darkConcreteMat);
  pedestalCore.position.set(0, 3.25, 0);
  group.add(pedestalCore);

  // Recessed bronze glass lobby bands on lower pedestal
  const lowerLobbyGlass = new THREE.Mesh(new THREE.BoxGeometry(34.4, 3.6, 22), glassBandMat);
  lowerLobbyGlass.position.set(0, 2.4, 0);
  group.add(lowerLobbyGlass);
  const lowerLobbyGlassZ = new THREE.Mesh(new THREE.BoxGeometry(22, 3.6, 34.4), glassBandMat);
  lowerLobbyGlassZ.position.set(0, 2.4, 0);
  group.add(lowerLobbyGlassZ);

  pushLocalCollider(
    colliders,
    'geisel_pedestal_core',
    wp.x,
    baseY,
    wp.z,
    rotY,
    0,
    3.25,
    0,
    17.2,
    3.3,
    17.2,
    0,
    false,
    undefined,
    'geisel_pedestal'
  );

  // 3. 3rd-Floor Outdoor Forum Terrace (y = 6.5m, 56m x 56m octagonal terrace)
  const forumY = 6.5;
  const forumThickness = 0.8;
  const forumDeck = makeOctagonTierMesh(56, forumThickness, concreteMat);
  forumDeck.position.set(0, forumY - forumThickness, 0);
  group.add(forumDeck);

  // Perimeter support columns holding up the overhanging Forum terrace around r = 24m
  const colPositions: Array<[number, number]> = [
    [-22, -22], [0, -24], [22, -22],
    [-24, 0], [24, 0],
    [-22, 22], [22, 22],
    [-12, 24], [12, 24],
    [24, -12], [24, 12],
  ];
  const colGeo = new THREE.BoxGeometry(1.1, forumY - forumThickness, 1.1);
  for (let i = 0; i < colPositions.length; i++) {
    const [cx, cz] = colPositions[i];
    const col = new THREE.Mesh(colGeo, concreteMat);
    col.position.set(cx, (forumY - forumThickness) * 0.5, cz);
    group.add(col);
  }

  // Walkable Forum Terrace colliders (main octagon approximated by 3 overlapping walkable boxes)
  pushLocalCollider(
    colliders,
    'geisel_forum_center',
    wp.x,
    baseY,
    wp.z,
    rotY,
    0,
    forumY - 0.4,
    0,
    27.5,
    0.4,
    21.5,
    0,
    true,
    undefined,
    'geisel_forum'
  );
  pushLocalCollider(
    colliders,
    'geisel_forum_ns',
    wp.x,
    baseY,
    wp.z,
    rotY,
    0,
    forumY - 0.4,
    0,
    21.5,
    0.4,
    27.5,
    0,
    true,
    undefined,
    'geisel_forum'
  );

  // Forum concrete parapet walls (with gaps for South/West/East stairs & ramps)
  const parapetSections: Array<[number, number, number, number]> = [
    [-19, -27.3, 14, 0.9],
    [19, -27.3, 14, 0.9],
    [0, -27.3, 18, 0.9],
    [-27.3, -16, 0.9, 14],
    [-27.3, 16, 0.9, 14],
    [27.3, -16, 0.9, 14],
    [27.3, 16, 0.9, 14],
  ];
  for (let i = 0; i < parapetSections.length; i++) {
    const [px, pz, pw, pd] = parapetSections[i];
    const wall = new THREE.Mesh(new THREE.BoxGeometry(pw, 1.05, pd), concreteMat);
    wall.position.set(px, forumY + 0.52, pz);
    group.add(wall);
    pushLocalCollider(
      colliders,
      `geisel_forum_parapet_${i}`,
      wp.x,
      baseY,
      wp.z,
      rotY,
      px,
      forumY + 0.52,
      pz,
      pw * 0.5,
      0.55,
      pd * 0.5,
      0,
      false,
      undefined,
      'geisel_parapet'
    );
  }

  // 4. Monumental Stairs & Wide Architectural Ramps up to Forum (y = 0 -> y = 6.5m)
  // Helper to build visual + walkable stair flight
  const buildStairFlight = (
    id: string,
    cx: number,
    zBottom: number,
    zTop: number,
    width: number,
    steps: number,
    isXAxis = false
  ) => {
    const run = Math.abs(zTop - zBottom);
    const stepDepth = run / steps;
    const stepH = forumY / steps;

    for (let s = 0; s < steps; s++) {
      const h = (s + 1) * stepH;
      const t = (s + 0.5) / steps;
      const pos = zBottom + (zTop - zBottom) * t;
      const geo = isXAxis
        ? new THREE.BoxGeometry(stepDepth + 0.05, h, width)
        : new THREE.BoxGeometry(width, h, stepDepth + 0.05);
      const stepMesh = new THREE.Mesh(geo, concreteMat);
      if (isXAxis) {
        stepMesh.position.set(pos, h * 0.5, cx);
      } else {
        stepMesh.position.set(cx, h * 0.5, pos);
      }
      group.add(stepMesh);
    }

    // Cheek walls flanking the stairs
    const midPos = (zBottom + zTop) * 0.5;
    const slopeAngle = Math.atan2(forumY, run);
    const cheekLen = Math.hypot(run, forumY);
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(
        isXAxis
          ? new THREE.BoxGeometry(cheekLen, 1.1, 0.5)
          : new THREE.BoxGeometry(0.5, 1.1, cheekLen),
        darkConcreteMat
      );
      if (isXAxis) {
        const dir = zTop < zBottom ? 1 : -1;
        cheek.position.set(midPos, forumY * 0.5 + 0.35, cx + side * (width * 0.5 + 0.25));
        cheek.rotation.z = dir * slopeAngle;
      } else {
        const dir = zTop < zBottom ? 1 : -1;
        cheek.position.set(cx + side * (width * 0.5 + 0.25), forumY * 0.5 + 0.35, midPos);
        cheek.rotation.x = dir * slopeAngle;
      }
      group.add(cheek);
    }

    if (isXAxis) {
      addSegmentedRampColliders(
        colliders,
        id,
        wp.x,
        baseY,
        wp.z,
        rotY,
        zBottom,
        cx,
        zTop,
        cx,
        0,
        forumY,
        width,
        8,
        'geisel_stair'
      );
    } else {
      addSegmentedRampColliders(
        colliders,
        id,
        wp.x,
        baseY,
        wp.z,
        rotY,
        cx,
        zBottom,
        cx,
        zTop,
        0,
        forumY,
        width,
        8,
        'geisel_stair'
      );
    }
  };

  // Flanking South Monumental Stairs (leaving x in [-8, +8] open at z=31 for geisel_south_forum portal!)
  buildStairFlight('geisel_stair_south_w', -15, 44, 27.5, 9, 18, false);
  buildStairFlight('geisel_stair_south_e', 15, 44, 27.5, 9, 18, false);

  // Wide Architectural Ramps on South-West & South-East + West Approach
  const buildRamp = (
    id: string,
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    width: number
  ) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const run = Math.hypot(dx, dz);
    const len = Math.hypot(run, forumY);
    const yaw = Math.atan2(dx, dz);
    const pitch = Math.atan2(forumY, run);

    const rampGroup = new THREE.Group();
    rampGroup.position.set((x0 + x1) * 0.5, forumY * 0.5, (z0 + z1) * 0.5);
    rampGroup.rotation.y = yaw;

    const slab = new THREE.Mesh(new THREE.BoxGeometry(width, 0.7, len), concreteMat);
    slab.rotation.x = -pitch;
    rampGroup.add(slab);

    // Architectural concrete curb rails
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.0, len), darkConcreteMat);
      rail.position.set(side * (width * 0.5 - 0.22), 0.55, 0);
      rail.rotation.x = -pitch;
      rampGroup.add(rail);
    }
    group.add(rampGroup);

    addSegmentedRampColliders(
      colliders,
      id,
      wp.x,
      baseY,
      wp.z,
      rotY,
      x0,
      z0,
      x1,
      z1,
      0,
      forumY,
      width - 0.6,
      8,
      'geisel_ramp'
    );
  };

  // Two sweeping concrete ramps leading onto the Forum terrace
  buildRamp('geisel_ramp_sw', -25, 51, -25, 27.5, 5.5);
  buildRamp('geisel_ramp_se', 25, 51, 25, 27.5, 5.5);
  buildRamp('geisel_ramp_west', -49, 0, -27.5, 0, 7.0);
  // East flanking stairs (leaving z in [-7, +7] open at x=31 for geisel_east_entrance portal!)
  buildStairFlight('geisel_stair_east_n', -13, 44, 27.5, 8, 18, true);
  buildStairFlight('geisel_stair_east_s', 13, 44, 27.5, 8, 18, true);

  // Glass entry pavilions flanking the south entrance corridor, between the piers and the stairs
  for (const side of [-1, 1]) {
    const pavilionX = side * 16.5;
    const pavilionZ = 21.25;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.5, 8), darkConcreteMat);
    roof.position.set(pavilionX, 4.45, pavilionZ);
    group.add(roof);
    const glassBox = new THREE.Mesh(new THREE.BoxGeometry(6, 3.9, 7.5), glassBandMat);
    glassBox.position.set(pavilionX, 2.2, pavilionZ);
    group.add(glassBox);
    pushLocalCollider(
      colliders,
      `geisel_entry_pavilion_${side}`,
      wp.x,
      baseY,
      wp.z,
      rotY,
      pavilionX,
      2.1,
      pavilionZ,
      3,
      2.1,
      3.75,
      0,
      false,
      undefined,
      'geisel_pavilion'
    );
  }

  // 5. 16 Massive Angled Reinforced-Concrete Piers (Bents) rising from the plaza, outside the
  // recessed lobby glass, and splaying outward to meet the floor-6 cantilever.
  const bentBottomY = 0;
  const bentBottomR = 19.0;
  const bentTopR = 30.2;
  const bentTopY = 23.1;
  const bentOffsets = [-12, -4, 4, 12];

  for (let side = 0; side < 4; side++) {
    const sideYaw = (side * Math.PI) / 2;
    const cos = Math.cos(sideYaw);
    const sin = Math.sin(sideYaw);

    for (let b = 0; b < bentOffsets.length; b++) {
      const lateral = bentOffsets[b];
      const p0 = new THREE.Vector3(
        lateral * cos + bentBottomR * sin,
        bentBottomY,
        -lateral * sin + bentBottomR * cos
      );
      const p1 = new THREE.Vector3(
        lateral * cos + bentTopR * sin,
        bentTopY,
        -lateral * sin + bentTopR * cos
      );

      const dir = new THREE.Vector3().subVectors(p1, p0);
      const length = dir.length();
      const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);

      // Tapered concrete bent profile
      const pierGeo = new THREE.BoxGeometry(2.0, length, 2.6);
      const pier = new THREE.Mesh(pierGeo, concreteMat);
      pier.position.copy(mid);
      pier.quaternion.setFromUnitVectors(UP_AXIS, dir.clone().normalize());
      group.add(pier);

      // Pier base collider on Forum terrace
      pushLocalCollider(
        colliders,
        `geisel_bent_${side}_${b}`,
        wp.x,
        baseY,
        wp.z,
        rotY,
        p0.x,
        1.4,
        p0.z,
        0.95,
        1.4,
        1.2,
        sideYaw,
        false,
        undefined,
        'geisel_pier'
      );
    }
  }

  // Central octagonal elevator/stair tower shaft passing from Forum (6.5m) up through upper tiers
  const centralCore = makeOctagonTierMesh(22, 34 - forumY, darkConcreteMat);
  centralCore.position.set(0, forumY, 0);
  group.add(centralCore);
  pushLocalCollider(
    colliders,
    'geisel_forum_elevator_core',
    wp.x,
    baseY,
    wp.z,
    rotY,
    0,
    forumY + 4,
    0,
    11,
    4,
    11,
    0,
    false,
    undefined,
    'geisel_core'
  );

  // 6. Six Stepped Inverted-Ziggurat Cantilevered Upper Tiers (Floors 4–8)
  // Widest at Floor 6 (61m across), stepping back at Floors 7 & 8
  const tiers: Array<{ span: number; yBottom: number; height: number; glassH: number }> = [
    { span: 35, yBottom: 13.0, height: 3.3, glassH: 2.3 },
    { span: 44, yBottom: 16.3, height: 3.4, glassH: 2.4 },
    { span: 53, yBottom: 19.7, height: 3.4, glassH: 2.4 },
    { span: 61, yBottom: 23.1, height: 3.7, glassH: 2.6 }, // Floor 6 widest (61m!)
    { span: 49, yBottom: 26.8, height: 3.6, glassH: 2.5 }, // Floor 7 step-back
    { span: 37, yBottom: 30.4, height: 3.6, glassH: 2.5 }, // Floor 8 top ziggurat
  ];

  for (let i = 0; i < tiers.length; i++) {
    const tier = tiers[i];
    const spandrelH = tier.height - tier.glassH;

    // Lower concrete soffit / spandrel beam
    const spandrel = makeOctagonTierMesh(tier.span, spandrelH, concreteMat);
    spandrel.position.set(0, tier.yBottom, 0);
    group.add(spandrel);

    // Recessed continuous dark bronze reflective glass band
    const glass = makeOctagonTierMesh(tier.span - 0.9, tier.glassH, glassBandMat);
    glass.position.set(0, tier.yBottom + spandrelH, 0);
    group.add(glass);

    // Subtle exterior steel mullion ring every tier
    const capRing = makeOctagonTierMesh(tier.span + 0.25, 0.25, steelMat);
    capRing.position.set(0, tier.yBottom + tier.height - 0.2, 0);
    group.add(capRing);
  }

  // Rooftop crown and service enclosure, capped at the published 35 m height.
  const roofCap = makeOctagonTierMesh(37.5, 0.65, concreteMat);
  roofCap.position.set(0, 34.0, 0);
  group.add(roofCap);

  const penthouse = makeOctagonTierMesh(16, spec.height - 34.65, darkConcreteMat);
  penthouse.position.set(0, 34.65, 0);
  group.add(penthouse);

  enableShadows(group, true, true);
  return { group, colliders, emissiveMaterials, animatedCallbacks: [] };
}

/**
 * RIMAC Arena + adjacent RIMAC Field athletic running track & turf pitch.
 */
export function buildRimacArena(
  spec: BuildingSpec,
  baseY: number,
  textures: UcsdTextureSet
): LandmarkBuildResult {
  const group = new THREE.Group();
  group.name = `landmark_${spec.id}`;
  const wp = geoToWorld(spec.coord, baseY);
  const rotY = THREE.MathUtils.degToRad(spec.rotationDeg);
  group.position.set(wp.x, baseY, wp.z);
  group.rotation.y = rotY;

  const colliders: ColliderBox[] = [];
  const emissiveMaterials: THREE.MeshStandardMaterial[] = [];

  const concreteMat = makeConcreteMat(textures, 5, 2, 0xbab6ac);
  const metalPanelMat = new THREE.MeshStandardMaterial({
    color: spec.primaryColor,
    roughness: 0.42,
    metalness: 0.65,
  });
  const navyMat = new THREE.MeshStandardMaterial({
    color: 0x182b49,
    roughness: 0.5,
    metalness: 0.35,
  });
  const glassMat = makeCurtainGlassMat(textures, 6, 2, emissiveMaterials);

  const w = spec.width;
  const d = spec.depth;
  const h = spec.height;

  // Compute lowest terrain corner so RIMAC's sloped east side sits solidly on the DEM
  let minCornerY = baseY;
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  for (const sx of [-0.5, 0.5]) {
    for (const sz of [-0.5, 0.5]) {
      const lx = sx * w;
      const lz = sz * d;
      const cx = wp.x + lx * cosR + lz * sinR;
      const cz = wp.z - lx * sinR + lz * cosR;
      minCornerY = Math.min(minCornerY, sampleElevation(cx, cz));
    }
  }
  const plinthBottomLocal = Math.min(-1.2, minCornerY - baseY - 1.5);
  const podiumTopLocal = h * 0.42 - 0.8;
  const podiumH = podiumTopLocal - plinthBottomLocal;

  // Lower CMU/concrete podium base (extended to plinthBottomLocal on sloped terrain)
  const podium = new THREE.Mesh(new THREE.BoxGeometry(w, podiumH, d), concreteMat);
  podium.position.set(0, plinthBottomLocal + podiumH * 0.5, 0);
  group.add(podium);

  // Upper metallic arena drum + UCSD Navy band
  const drum = new THREE.Mesh(new THREE.BoxGeometry(w - 8, h * 0.52, d - 8), metalPanelMat);
  drum.position.set(0, h * 0.65, 0);
  group.add(drum);

  const navyBand = new THREE.Mesh(new THREE.BoxGeometry(w - 7.4, 2.4, d - 7.4), navyMat);
  navyBand.position.set(0, h * 0.46, 0);
  group.add(navyBand);

  // Glass concourse lobbies (South & West)
  const southLobby = new THREE.Mesh(new THREE.BoxGeometry(38, 8.5, 4), glassMat);
  southLobby.position.set(0, 4.25, d * 0.5 - 1);
  group.add(southLobby);

  const westLobby = new THREE.Mesh(new THREE.BoxGeometry(4, 8.5, 32), glassMat);
  westLobby.position.set(-w * 0.5 + 1, 4.25, 0);
  group.add(westLobby);

  // Exposed steel roof trusses spanning RIMAC Arena
  const trussMat = new THREE.MeshStandardMaterial({
    color: 0xd0d5da,
    roughness: 0.35,
    metalness: 0.72,
  });
  for (let i = -3; i <= 3; i++) {
    const truss = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.2, d - 6), trussMat);
    truss.position.set(i * 12, h + 0.5, 0);
    group.add(truss);
  }

  const colliderBottom = Math.min(-1.0, plinthBottomLocal);
  const colliderTop = h + 1.0;
  pushLocalCollider(
    colliders,
    'rimac_arena_body',
    wp.x,
    baseY,
    wp.z,
    rotY,
    0,
    (colliderTop + colliderBottom) * 0.5,
    0,
    w * 0.49,
    (colliderTop - colliderBottom) * 0.5,
    d * 0.49,
    0,
    false,
    undefined,
    'rimac_arena'
  );

  // Adjacent RIMAC / Marshall Athletic Track & Field (south of RIMAC Arena around local (-16, -0.2, +95))
  const fieldCenterX = -16;
  const fieldCenterZ = 96;
  const fieldWorldY = sampleElevation(wp.x + fieldCenterX, wp.z + fieldCenterZ);
  const fieldLocalY = fieldWorldY - baseY + 0.08;

  const trackMat = new THREE.MeshStandardMaterial({
    color: 0xa44535,
    roughness: 0.88,
  });
  const turfMat = makeSurfaceProcedural(new THREE.MeshStandardMaterial({
    color: 0x4b8739,
    roughness: 0.9,
  }), 'lawn', SURFACE_TEXTURE_MEAN.campusGrass);
  const lineMat = new THREE.MeshStandardMaterial({
    color: 0xf4f4f0,
    roughness: 0.7,
  });

  // Oval running track (stadium shape via scaled cylinder + straightaway)
  const trackOuter = new THREE.Mesh(new THREE.BoxGeometry(82, 0.14, 52), trackMat);
  trackOuter.position.set(fieldCenterX, fieldLocalY, fieldCenterZ);
  group.add(trackOuter);

  const turfPitch = new THREE.Mesh(new THREE.BoxGeometry(66, 0.18, 36), turfMat);
  turfPitch.position.set(fieldCenterX, fieldLocalY + 0.02, fieldCenterZ);
  group.add(turfPitch);

  // White pitch & track lane markings
  for (const dz of [-18.2, 18.2]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(66, 0.2, 0.35), lineMat);
    stripe.position.set(fieldCenterX, fieldLocalY + 0.04, fieldCenterZ + dz);
    group.add(stripe);
  }
  const midLine = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.2, 36), lineMat);
  midLine.position.set(fieldCenterX, fieldLocalY + 0.04, fieldCenterZ);
  group.add(midLine);

  // 4 stadium floodlight towers
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x454a50, metalness: 0.65 });
  const lampHeadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(0xfff2cc),
    emissiveIntensity: 0.45,
  });
  emissiveMaterials.push(lampHeadMat);
  for (const sx of [-44, 44]) {
    for (const sz of [-29, 29]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.45, 22, 8), poleMat);
      pole.position.set(fieldCenterX + sx, fieldLocalY + 11, fieldCenterZ + sz);
      group.add(pole);

      const rack = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.4, 0.8), lampHeadMat);
      rack.position.set(fieldCenterX + sx, fieldLocalY + 22, fieldCenterZ + sz);
      rack.lookAt(fieldCenterX, fieldLocalY, fieldCenterZ);
      group.add(rack);
    }
  }

  enableShadows(group, true, true);
  return { group, colliders, emissiveMaterials, animatedCallbacks: [] };
}

/**
 * Jacobs Hall (EBU1) + Do Ho Suh's "Fallen Star":
 * 7-story glass/concrete engineering tower + tilted 5-deg weathered-blue cottage perched on 7th floor corner.
 */
export function buildJacobsWithFallenStar(
  spec: BuildingSpec,
  baseY: number,
  textures: UcsdTextureSet,
  includeShell = true
): LandmarkBuildResult {
  const group = new THREE.Group();
  group.name = `landmark_${spec.id}`;
  const wp = geoToWorld(spec.coord, baseY);
  const rotY = THREE.MathUtils.degToRad(spec.rotationDeg);
  group.position.set(wp.x, baseY, wp.z);
  group.rotation.y = rotY;

  const colliders: ColliderBox[] = [];
  const emissiveMaterials: THREE.MeshStandardMaterial[] = [];

  const concrete = makeConcreteMat(textures, 2, 1, 0xcfcdc6);
  const roofing = new THREE.MeshStandardMaterial({ color: 0x9b9992, roughness: 0.95 });
  const sunshade = new THREE.MeshStandardMaterial({ color: 0x343c40, roughness: 0.67, metalness: 0.35 });
  const roofY = spec.height;
  const wingY = JACOBS_WING_HEIGHT;

  const batch = new Map<THREE.Material, THREE.Matrix4[]>();
  const placement = new THREE.Object3D();
  const addBox = (mat: THREE.Material, x: number, y: number, z: number,
    width: number, height: number, depth: number, yaw = 0) => {
    placement.position.set(x, y, z);
    placement.scale.set(width, height, depth);
    placement.rotation.y = yaw;
    placement.updateMatrix();
    if (!batch.has(mat)) batch.set(mat, []);
    batch.get(mat)!.push(placement.matrix.clone());
  };

  function buildVolume(
    ring: ReadonlyArray<readonly [number, number]>, bottom: number, top: number, tower: boolean,
    glass: THREE.MeshStandardMaterial, mullion: THREE.MeshStandardMaterial,
  ) {
    const outline = new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z)));
    const geometry = new THREE.ExtrudeGeometry(outline, { depth: top - bottom, bevelEnabled: false });
    const volume = new THREE.Mesh(geometry, [roofing, concrete]);
    volume.rotation.x = -Math.PI / 2;
    volume.position.y = bottom;
    volume.name = tower ? 'jacobs_survey_tower' : 'jacobs_survey_wings';
    group.add(volume);

    const signedArea = ring.reduce((sum, [x, z], i) => {
      const [nextX, nextZ] = ring[(i + 1) % ring.length];
      return sum + x * nextZ - nextX * z;
    }, 0);
    const side = Math.sign(signedArea);
    for (let i = 0; i < ring.length; i++) {
      const [x, z] = ring[i];
      const [nextX, nextZ] = ring[(i + 1) % ring.length];
      const length = Math.hypot(nextX - x, nextZ - z);
      if (length < 0.2) continue;
      const dx = (nextX - x) / length;
      const dz = (nextZ - z) / length;
      const outwardX = side * dz;
      const outwardZ = -side * dx;
      const yaw = Math.atan2(-dz, dx);
      const cx = (x + nextX) / 2;
      const cz = (z + nextZ) / 2;
      const panel = (mat: THREE.Material, along: number, y: number, width: number, height: number, depth: number, out: number) =>
        addBox(mat, cx + along * dx + out * outwardX, y, cz + along * dz + out * outwardZ,
          width, height, depth, yaw);

      pushLocalCollider(colliders, `jacobs_${tower ? 'tower' : 'wing'}_wall_${i}`,
        wp.x, baseY, wp.z, rotY, cx, (top + bottom) / 2, cz,
        length / 2 + 0.08, (top - bottom) / 2, 0.15, yaw, false, undefined, 'jacobs_hall');
      panel(concrete, 0, top + 0.23, length + 0.12, 0.49, 0.22, 0.035);

      // The projecting piers along Warren Mall have narrow stacked window bays.
      // Keep the far-east pier's top panel solid for the school name.
      if (!tower && outwardZ > 0.85 && cz > 16 && length > 3.5 && length < 5.2) {
        for (const y of [3.45, 6.85, 10.25]) {
          panel(glass, 0, y, length * 0.57, 2.24, 0.09, 0.095);
          panel(mullion, 0, y, 0.08, 2.24, 0.08, 0.15);
          panel(concrete, 0, y + 1.15, length * 0.62, 0.22, 0.53, 0.29);
        }
      }
      const bayMinimum = tower ? 4 : 5.8;
      if (length < bayMinimum) continue;
      const bayCount = Math.max(1, Math.round((length - 1.1) / (tower ? 2.18 : 1.48)));
      const span = length - 1.1;
      const paneWidth = span / bayCount;
      if (tower) {
        const glassBottom = bottom + 0.56;
        const glassTop = top - 0.7;
        panel(glass, 0, (glassBottom + glassTop) / 2, span, glassTop - glassBottom, 0.1, 0.07);
        for (let i = 0; i <= bayCount; i++) {
          const outer = i === 0 || i === bayCount;
          panel(outer ? mullion : sunshade, -span / 2 + i * paneWidth, (glassBottom + glassTop) / 2,
            outer ? 0.17 : 0.05, glassTop - glassBottom, 0.09, 0.14);
        }
        for (let y = glassBottom + 2.2; y < glassTop; y += 2.2) {
          panel(sunshade, 0, y, span, 0.055, 0.085, 0.14);
        }
        for (const y of [glassBottom, glassTop]) panel(mullion, 0, y, span, 0.16, 0.11, 0.14);
      } else {
        const floorHeight = wingY / 4;
        for (let floor = 0; floor < 4; floor++) {
          const sill = floor * floorHeight + 1.05;
          const glassHeight = floor === 0 ? 2.48 : 1.86;
          panel(glass, 0, sill + glassHeight / 2, span, glassHeight, 0.09, 0.075);
          for (let i = 0; i <= bayCount; i++) {
            panel(mullion, -span / 2 + i * paneWidth, sill + glassHeight / 2, 0.065, glassHeight, 0.06, 0.13);
          }
          if (floor > 0) {
            panel(sunshade, 0, sill + glassHeight + 0.08, span + 0.18, 0.13, 0.94, 0.53);
            for (let i = 0; i <= bayCount; i++) {
              panel(sunshade, -span / 2 + i * paneWidth, sill + glassHeight - 0.09, 0.06, 0.25, 0.94, 0.53);
            }
          }
        }
      }
    }
  }

  // The bare-earth survey governs how far the foundations extend under the slope.
  if (includeShell) {
    const glass = makeCurtainGlassMat(textures, 1, 1, emissiveMaterials);
    if (typeof document !== 'undefined') {
      glass.envMap = getVehicleMaterialLibrary().vehicleTextures.envMap;
      glass.envMapIntensity = 1.45;
    }
    const mullion = new THREE.MeshStandardMaterial({ color: 0x763a39, roughness: 0.82 });
    const lowestGround = Math.min(...JACOBS_WING_RING.map(([x, z]) => sampleElevation(wp.x + x, wp.z + z) - baseY));
    buildVolume(JACOBS_WING_RING, Math.min(-0.6, lowestGround - 0.6), wingY, false, glass, mullion);
    buildVolume(JACOBS_TOWER_RING, wingY, roofY, true, glass, mullion);
  }

  if (includeShell) {
    // Warren Mall entry set back between the narrow concrete bays.
    const entranceX = 3.4;
    const entranceZ = -1.65;
    const entranceY = sampleElevation(wp.x + entranceX, wp.z + entranceZ + 1.8) - baseY;
    const entryGlass = makeCurtainGlassMat(textures, 2, 1, emissiveMaterials);
    addBox(entryGlass, entranceX, entranceY + 1.58, entranceZ + 0.11, 4.35, 3.14, 0.14);
    for (const offset of [-2.15, -1.1, 0, 1.1, 2.15]) {
      addBox(sunshade, entranceX + offset, entranceY + 1.55, entranceZ + 0.21, 0.09, 3.12, 0.09);
    }
    addBox(sunshade, entranceX, entranceY + 3.42, entranceZ + 1.45, 5.3, 0.21, 2.94);

    const westX = -75.62;
    const westZ = -16.7;
    const westY = sampleElevation(wp.x + westX - 1, wp.z + westZ) - baseY;
    addBox(entryGlass, westX - 0.28, westY + 1.43, westZ, 3.85, 2.85, 0.14, Math.PI / 2);
    for (const offset of [-1.92, -0.96, 0, 0.96, 1.92]) {
      addBox(sunshade, westX - 0.38, westY + 1.44, westZ + offset, 0.07, 2.88, 0.08);
    }
    addBox(concrete, westX - 0.72, westY + 3.04, westZ, 1.75, 0.24, 4.3);
  }

  if (typeof document !== 'undefined') {
    const label = document.createElement('canvas');
    label.width = 512;
    label.height = 146;
    const ctx = label.getContext('2d');
    if (ctx) {
      ctx.font = 'bold 39px Georgia, serif';
      ctx.fillStyle = '#28282a';
      ctx.textAlign = 'center';
      ctx.fillText('Irwin & Joan Jacobs', 256, 57);
      ctx.fillText('School of Engineering', 256, 112);
      const texture = new THREE.CanvasTexture(label);
      texture.colorSpace = THREE.SRGBColorSpace;
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.86, 1.1),
        new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }));
      sign.position.set(14.46, wingY - 2.5, 17.88);
      group.add(sign);
      if (!includeShell) {
        const lobbyLabel = document.createElement('canvas');
        lobbyLabel.width = 384;
        lobbyLabel.height = 64;
        const lobbyCtx = lobbyLabel.getContext('2d');
        if (lobbyCtx) {
          lobbyCtx.fillStyle = '#ddd6c9';
          lobbyCtx.fillRect(0, 0, 384, 64);
          lobbyCtx.fillStyle = '#242426';
          lobbyCtx.font = '29px Georgia, serif';
          lobbyCtx.textAlign = 'center';
          lobbyCtx.fillText('Jacobs Hall', 192, 42);
          const lobbyTexture = new THREE.CanvasTexture(lobbyLabel);
          lobbyTexture.colorSpace = THREE.SRGBColorSpace;
          const lobbySign = new THREE.Mesh(new THREE.PlaneGeometry(3.32, 0.40),
            new THREE.MeshBasicMaterial({ map: lobbyTexture }));
          const y = sampleElevation(wp.x - 46.3, wp.z + 4.6) - baseY;
          lobbySign.name = 'jacobs_south_lobby_sign';
          lobbySign.position.set(-46.3, y + 3.62, 4.78);
          group.add(lobbySign);
        }
      }
    }
  }

  // Roof equipment and the small, separate garden terrace at Fallen Star.
  addBox(roofing, includeShell ? -25 : -20.5, roofY + 0.55, -24, 12.6, 1.1, 5.8);
  addBox(sunshade, includeShell ? -25 : -20.5, roofY + 0.65, -24, 10.6, 0.35, 6.0);
  addBox(roofing, -28, wingY + 0.55, -56, 7, 1.1, 8);
  const garden = makeSurfaceProcedural(new THREE.MeshStandardMaterial({ roughness: 0.9 }), 'lawn', SURFACE_TEXTURE_MEAN.campusGrass);
  const brick = new THREE.MeshStandardMaterial({ map: cloneTex(textures.libraryWalkPavers, 4, 2), color: 0xae6658, roughness: 0.88 });
  addBox(garden, -30.5, wingY + 0.08, 5.4, 13.5, 0.14, 5.1);
  addBox(brick, -31.1, wingY + 0.13, 8.85, 12.4, 0.24, 2.0);
  for (let x = -36.5; x <= -24; x += 2.5) {
    addBox(sunshade, x, wingY + 0.52, 3, 0.075, 1.05, 0.075);
  }
  addBox(sunshade, -30.3, wingY + 1.01, 3, 12.5, 0.075, 0.075);

  const unit = new THREE.BoxGeometry(1, 1, 1);
  for (const [mat, matrices] of batch) {
    const mesh = new THREE.InstancedMesh(unit, mat, matrices.length);
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
  }

  if (!includeShell) {
    const plants = new THREE.Group();
    plants.name = 'jacobs_fallen_star_roof_garden';
    const stoneEdge = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.45, 0.42), concrete);
    stoneEdge.position.set(-30.4, wingY + 0.28, 9.69);
    plants.add(stoneEdge);
    const leaves = new THREE.IcosahedronGeometry(1, 2);
    const ivy = new THREE.MeshStandardMaterial({ color: 0x355229, roughness: 0.95, flatShading: true });
    const hedge = new THREE.MeshStandardMaterial({ color: 0x657c38, roughness: 0.93, flatShading: true });
    for (let i = 0; i < 11; i++) {
      const bush = new THREE.Mesh(leaves, i % 3 === 0 ? ivy : hedge);
      bush.scale.set(0.86, 0.50 + 0.16 * Math.sin(i * 1.5), 0.63);
      bush.position.set(-35.5 + i * 1.05, wingY + 0.69, 9.45 + 0.20 * Math.cos(i * 1.7));
      plants.add(bush);
    }
    for (const [x, z, drop] of [[-34.4, 10.16, 1.5], [-30.8, 10.03, 2.4], [-26.8, 10.02, 1.8]]) {
      for (let row = 0; row < 5; row++) {
        const strand = new THREE.Mesh(leaves, ivy);
        strand.scale.set(0.38 - row * 0.042, 0.34, 0.19);
        strand.position.set(x + row * 0.08, wingY + 0.42 - drop * row / 4, z);
        plants.add(strand);
      }
    }
    group.add(plants);
  }

  // Fallen Star hangs over the south face of the wing, below the tall glass tower.
  const cottageGroup = new THREE.Group();
  cottageGroup.name = 'stuart_fallen_star';
  cottageGroup.position.set(-32.7, wingY + 0.36, 12.3);
  cottageGroup.rotation.set(
    THREE.MathUtils.degToRad(3.2),
    THREE.MathUtils.degToRad(-14),
    THREE.MathUtils.degToRad(5.0)
  );

  const sidingMat = new THREE.MeshStandardMaterial({
    color: 0x6b92ad, // Weathered New England sky blue
    roughness: 0.82,
  });
  const whiteTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf4f2eb,
    roughness: 0.65,
  });
  const shingleMat = new THREE.MeshStandardMaterial({
    color: 0x3b3d42,
    roughness: 0.92,
  });
  const chimneyBrickMat = new THREE.MeshStandardMaterial({
    color: 0x9b4536,
    roughness: 0.88,
  });
  const warmGlowWinMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a8,
    emissive: new THREE.Color(0xffbe55),
    emissiveIntensity: 0.95,
    roughness: 0.25,
  });
  emissiveMaterials.push(warmGlowWinMat);

  // Cottage body (5.8m x 3.8m x 7.2m)
  const houseBody = new THREE.Mesh(new THREE.BoxGeometry(5.8, 3.6, 7.2), sidingMat);
  houseBody.position.set(0, 1.8, 0);
  cottageGroup.add(houseBody);

  // Pitched gable roof
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-3.3, 0);
  roofShape.lineTo(0, 2.3);
  roofShape.lineTo(3.3, 0);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 7.8, bevelEnabled: false });
  roofGeo.translate(0, 0, -3.9);
  const roofMesh = new THREE.Mesh(roofGeo, shingleMat);
  roofMesh.position.set(0, 3.6, 0);
  cottageGroup.add(roofMesh);

  // White corner trim & eaves
  for (const sx of [-2.92, 2.92]) {
    for (const sz of [-3.62, 3.62]) {
      const corner = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.65, 0.18), whiteTrimMat);
      corner.position.set(sx, 1.82, sz);
      cottageGroup.add(corner);
    }
  }

  // Red-brick chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.4, 0.85), chimneyBrickMat);
  chimney.position.set(1.4, 5.2, -1.2);
  cottageGroup.add(chimney);

  // Glowing interior windows with white trim on all sides
  for (const sz of [-1.8, 1.8]) {
    const frameW = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.45, 1.15), whiteTrimMat);
    frameW.position.set(-2.92, 2.0, sz);
    cottageGroup.add(frameW);
    const paneW = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.15, 0.85), warmGlowWinMat);
    paneW.position.set(-2.92, 2.0, sz);
    cottageGroup.add(paneW);
  }
  const frontFrame = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.45, 0.18), whiteTrimMat);
  frontFrame.position.set(-1.1, 2.0, 3.62);
  cottageGroup.add(frontFrame);
  const frontPane = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 0.22), warmGlowWinMat);
  frontPane.position.set(-1.1, 2.0, 3.62);
  cottageGroup.add(frontPane);

  group.add(cottageGroup);

  enableShadows(group, true, true);
  return { group, colliders, emissiveMaterials, animatedCallbacks: [] };
}

/**
 * Epstein Family Amphitheater:
 * Sweeping tiered bowl seating + sloped green lawn + diagrid timber/steel canopy shell over stage.
 */
export function buildEpsteinAmphitheater(
  spec: BuildingSpec,
  baseY: number,
  textures: UcsdTextureSet
): LandmarkBuildResult {
  const group = new THREE.Group();
  group.name = `landmark_${spec.id}`;
  const wp = geoToWorld(spec.coord, baseY);
  const rotY = THREE.MathUtils.degToRad(spec.rotationDeg);
  group.position.set(wp.x, baseY, wp.z);
  group.rotation.y = rotY;

  const colliders: ColliderBox[] = [];
  const emissiveMaterials: THREE.MeshStandardMaterial[] = [];

  const concreteMat = makeConcreteMat(textures, 4, 2, 0xc7c1b6);
  const woodMat = new THREE.MeshStandardMaterial({
    map: cloneTex(textures.pierConcreteTimber, 4, 3),
    color: 0xc2986b,
    roughness: 0.78,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x383d44,
    roughness: 0.42,
    metalness: 0.7,
  });
  const grassMat = makeSurfaceProcedural(new THREE.MeshStandardMaterial({
    roughness: 0.92,
  }), 'lawn', SURFACE_TEXTURE_MEAN.campusGrass);

  // 1. Performance Stage Deck (East side of bowl, x = +16)
  const stage = new THREE.Mesh(new THREE.BoxGeometry(16, 1.3, 24), woodMat);
  stage.position.set(17, 0.55, 0);
  group.add(stage);

  const stageWall = new THREE.Mesh(new THREE.BoxGeometry(1.5, 7.5, 22), concreteMat);
  stageWall.position.set(25.5, 3.75, 0);
  group.add(stageWall);

  pushLocalCollider(
    colliders,
    'epstein_stage',
    wp.x,
    baseY,
    wp.z,
    rotY,
    17,
    0.55,
    0,
    8,
    0.65,
    12,
    0,
    true,
    undefined,
    'epstein_stage'
  );
  pushLocalCollider(
    colliders,
    'epstein_backwall',
    wp.x,
    baseY,
    wp.z,
    rotY,
    25.5,
    3.75,
    0,
    0.8,
    3.75,
    11,
    0,
    false,
    undefined,
    'epstein_wall'
  );

  // 2. Sculptural Diagrid Steel & Timber Canopy Shell overarching the stage
  const canopyShellMat = new THREE.MeshStandardMaterial({
    map: cloneTex(textures.pierConcreteTimber, 5, 3),
    color: 0xc29568,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const canopyArc = new THREE.Mesh(
    new THREE.CylinderGeometry(15, 15, 25, 16, 1, true, -Math.PI * 0.38, Math.PI * 0.76),
    canopyShellMat
  );
  canopyArc.rotation.z = Math.PI / 2;
  canopyArc.rotation.y = Math.PI / 2;
  canopyArc.scale.set(1, 1, 0.48);
  canopyArc.position.set(16, 8.2, 0);
  group.add(canopyArc);

  // Diagrid steel ribs & V-struts supporting canopy
  for (let i = -3; i <= 3; i++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.45, 25), steelMat);
    rib.position.set(16 + i * 2.1, 13.8 - Math.abs(i) * 0.45, 0);
    group.add(rib);
  }
  for (const sz of [-11.5, 11.5]) {
    for (const sx of [9.5, 22.5]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 12.2, 8), steelMat);
      strut.position.set(sx, 6.1, sz);
      strut.rotation.z = sx < 15 ? -0.18 : 0.18;
      group.add(strut);
    }
  }

  // 3. Sweeping Semi-Circular Tiered Bowl Seating (ascending westward toward -X)
  const tierCount = 7;
  for (let t = 0; t < tierCount; t++) {
    const rInner = 14 + t * 3.0;
    const rOuter = rInner + 2.8;
    const tierY = 0.6 + t * 0.75;
    const tierGeo = new THREE.CylinderGeometry(
      rOuter,
      rOuter,
      tierY,
      20,
      1,
      false,
      Math.PI * 0.58,
      Math.PI * 0.84
    );
    const tierMat = t >= 5 ? grassMat : concreteMat;
    const tierMesh = new THREE.Mesh(tierGeo, tierMat);
    tierMesh.position.set(12, tierY * 0.5, 0);
    group.add(tierMesh);
  }

  // Walkable sloped seating ramp collider on West bowl
  addSegmentedRampColliders(
    colliders,
    'epstein_bowl_slope',
    wp.x,
    baseY,
    wp.z,
    rotY,
    -2,
    0,
    -26,
    0,
    0.5,
    5.4,
    36,
    5,
    'epstein_seating'
  );

  enableShadows(group, true, true);
  return { group, colliders, emissiveMaterials, animatedCallbacks: [] };
}

/**
 * York Hall (Revelle College):
 * Historic midcentury building featuring its iconic ~300-foot (88m) ground-level column arcade/breezeway.
 */
export function buildYorkHall(
  spec: BuildingSpec,
  baseY: number,
  textures: UcsdTextureSet
): LandmarkBuildResult {
  const group = new THREE.Group();
  group.name = `landmark_${spec.id}`;
  const wp = geoToWorld(spec.coord, baseY);
  const rotY = THREE.MathUtils.degToRad(spec.rotationDeg);
  group.position.set(wp.x, baseY, wp.z);
  group.rotation.y = rotY;

  const colliders: ColliderBox[] = [];
  const emissiveMaterials: THREE.MeshStandardMaterial[] = [];

  const concreteMat = makeConcreteMat(textures, 6, 2, 0xd9d2c4);
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentColor,
    roughness: 0.65,
  });
  const glassMat = makeBronzeGlassMat(textures, 8, 2, emissiveMaterials);

  const w = spec.width; // 88m (~300ft)
  const d = spec.depth; // 34m
  const h = spec.height; // 16m

  // Walkable breezeway slab
  const breezewayDeck = new THREE.Mesh(
    new THREE.BoxGeometry(w + 2, 0.4, d + 4),
    makeSurfaceProcedural(new THREE.MeshStandardMaterial({ roughness: 0.85 }), 'hard', SURFACE_TEXTURE_MEAN.sidewalkConcrete)
  );
  breezewayDeck.position.set(0, -0.1, 0);
  group.add(breezewayDeck);

  // Recessed ground-floor core (leaves full 300ft open colonnade along South +Z side!)
  const groundCore = new THREE.Mesh(new THREE.BoxGeometry(w - 6, 4.4, d - 10), concreteMat);
  groundCore.position.set(0, 2.2, -3);
  group.add(groundCore);

  // Upper 3-story midcentury volume overhanging the arcade
  const upperMass = new THREE.Mesh(new THREE.BoxGeometry(w, h - 4.4, d), concreteMat);
  upperMass.position.set(0, 4.4 + (h - 4.4) * 0.5, 0);
  group.add(upperMass);

  // Horizontal midcentury ribbon windows & vertical brise-soleil fins
  const ribbonGlass = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, h - 7.5, d - 2), glassMat);
  ribbonGlass.position.set(0, 10.2, 0);
  group.add(ribbonGlass);

  const finGeo = new THREE.BoxGeometry(0.38, h - 5.2, d + 0.6);
  for (let fx = -w * 0.5 + 4; fx <= w * 0.5 - 4; fx += 5.5) {
    const fin = new THREE.Mesh(finGeo, concreteMat);
    fin.position.set(fx, 10.2, 0);
    group.add(fin);
  }

  // Iconic 300-foot colonnade columns along the South breezeway
  const colGeo = new THREE.CylinderGeometry(0.42, 0.48, 4.5, 10);
  for (let cx = -w * 0.5 + 2; cx <= w * 0.5 - 2; cx += 5.5) {
    const col = new THREE.Mesh(colGeo, concreteMat);
    col.position.set(cx, 2.25, d * 0.5 - 1.2);
    group.add(col);
  }

  // Flat cantilevered roof fascia
  const roofEave = new THREE.Mesh(new THREE.BoxGeometry(w + 2.4, 0.65, d + 2.4), accentMat);
  roofEave.position.set(0, h + 0.2, 0);
  group.add(roofEave);

  pushLocalCollider(
    colliders,
    'york_hall_core',
    wp.x,
    baseY,
    wp.z,
    rotY,
    0,
    h * 0.5,
    -2.5,
    w * 0.48,
    h * 0.5 + 1,
    (d - 9) * 0.5,
    0,
    false,
    undefined,
    'york_hall'
  );

  enableShadows(group, true, true);
  return { group, colliders, emissiveMaterials, animatedCallbacks: [] };
}

/**
 * Galbraith Hall (Revelle Plaza):
 * Midcentury shell with stepped travertine/gold-accented roof overhang & plaza lobby.
 */
export function buildGalbraithHall(
  spec: BuildingSpec,
  baseY: number,
  textures: UcsdTextureSet
): LandmarkBuildResult {
  const group = new THREE.Group();
  group.name = `landmark_${spec.id}`;
  const wp = geoToWorld(spec.coord, baseY);
  const rotY = THREE.MathUtils.degToRad(spec.rotationDeg);
  group.position.set(wp.x, baseY, wp.z);
  group.rotation.y = rotY;

  const colliders: ColliderBox[] = [];
  const emissiveMaterials: THREE.MeshStandardMaterial[] = [];

  const stuccoMat = makeStuccoMat(textures, 4, 2, spec.primaryColor);
  const concreteMat = makeConcreteMat(textures, 4, 2, 0xd4ccbe);
  const goldAccentMat = new THREE.MeshStandardMaterial({
    color: spec.accentColor,
    roughness: 0.55,
    metalness: 0.28,
  });
  const glassMat = makeCurtainGlassMat(textures, 5, 2, emissiveMaterials);

  const w = spec.width;
  const d = spec.depth;
  const h = spec.height;

  const mainShell = new THREE.Mesh(new THREE.BoxGeometry(w - 4, h, d - 4), stuccoMat);
  mainShell.position.set(0, h * 0.5 - 0.5, 0);
  group.add(mainShell);

  // North Revelle Plaza glass lobby & stepped concrete perimeter colonnade
  const northLobby = new THREE.Mesh(new THREE.BoxGeometry(w - 10, 6.2, 3), glassMat);
  northLobby.position.set(0, 3.1, -d * 0.5 + 1.5);
  group.add(northLobby);

  const roofCanopy = new THREE.Mesh(new THREE.BoxGeometry(w + 3, 1.1, d + 3), concreteMat);
  roofCanopy.position.set(0, h + 0.3, 0);
  group.add(roofCanopy);

  const fascia = new THREE.Mesh(new THREE.BoxGeometry(w + 3.4, 0.45, d + 3.4), goldAccentMat);
  fascia.position.set(0, h + 0.9, 0);
  group.add(fascia);

  // Midcentury perimeter colonnade piers
  for (let i = -3; i <= 3; i++) {
    const px = i * (w * 0.14);
    for (const pz of [-d * 0.5 - 0.4, d * 0.5 + 0.4]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.75, h, 0.75), concreteMat);
      col.position.set(px, h * 0.5, pz);
      group.add(col);
    }
  }

  pushLocalCollider(
    colliders,
    'galbraith_hall_body',
    wp.x,
    baseY,
    wp.z,
    rotY,
    0,
    h * 0.5,
    0,
    w * 0.48,
    h * 0.5 + 1,
    d * 0.48,
    0,
    false,
    undefined,
    'galbraith_hall'
  );

  enableShadows(group, true, true);
  return { group, colliders, emissiveMaterials, animatedCallbacks: [] };
}

/**
 * Stuart Collection Sculptures:
 * - Sun God (Niki de Saint Phalle)
 * - Bear (Tim Hawkinson)
 * - Snake Path (Alexis Smith)
 * - Trees (Terry Allen lead-clad eucalyptus)
 * - Two Running Violet V Forms (Robert Irwin)
 */
export function buildStuartArtwork(
  spec: StuartArtworkSpec,
  textures: UcsdTextureSet
): LandmarkBuildResult {
  const group = new THREE.Group();
  group.name = `stuart_${spec.id}`;
  const colliders: ColliderBox[] = [];
  const emissiveMaterials: THREE.MeshStandardMaterial[] = [];
  const animatedCallbacks: Array<(t: number) => void> = [];

  const wp = geoToWorld(spec.coord, 0);
  const groundY = sampleElevation(wp.x, wp.z) + (spec.elevationOffset ?? 0);
  group.position.set(wp.x, groundY, wp.z);

  switch (spec.kind) {
    case 'sun_god': {
      // High concrete arch + vibrant glossy electric-blue, fiery-red, bright-yellow & black winged bird
      // Positioned at the east end of Sun God Lawn and rotated to face WNW across the lawn toward Muir College.
      group.rotation.y = -1.72;
      const concreteMat = makeConcreteMat(textures, 2, 2, 0xd8d3c8);
      const arch = new THREE.Shape();
      arch.moveTo(-2.25, -0.35);
      arch.lineTo(-2.25, 3.0);
      arch.absarc(0, 3.0, 2.25, Math.PI, 0, true);
      arch.lineTo(2.25, -0.35);
      arch.lineTo(1.4, -0.35);
      arch.lineTo(1.4, 3.0);
      arch.absarc(0, 3.0, 1.4, 0, Math.PI, false);
      arch.lineTo(-1.4, -0.35);
      arch.closePath();
      const archMesh = new THREE.Mesh(
        new THREE.ExtrudeGeometry(arch, { depth: 1.25, bevelEnabled: false, curveSegments: 14 }),
        concreteMat,
      );
      archMesh.position.z = -0.625;
      group.add(archMesh);

      const leafGeometry = new THREE.IcosahedronGeometry(1, 1);
      const vines = [
        new THREE.MeshStandardMaterial({ color: 0x2f4a1e, roughness: 0.96 }),
        new THREE.MeshStandardMaterial({ color: 0x3d5a24, roughness: 0.93 }),
        new THREE.MeshStandardMaterial({ color: 0x24401c, roughness: 0.91 }),
      ];
      for (const side of [-1, 1]) {
        for (let n = 0; n < 18; n++) {
          const t = (n + 0.5) / 18;
          const ivy = new THREE.Mesh(leafGeometry, vines[n % 3]);
          const phase = Math.max(0, t - 0.43) * 2.7;
          ivy.position.set(side * (1.88 * Math.cos(phase) + 0.12 * Math.cos(n * 2)),
            t < 0.43 ? t / 0.43 * 3.0 : 3.0 + 1.95 * Math.sin(phase),
            Math.sin(n * 2.4) * 0.78);
          ivy.scale.set(0.46, 0.42, 0.36);
          group.add(ivy);
        }
      }

      // Dense low shrub bed wrapping the arch base (sun-god.jpg / lawn-1.jpg show the bird
      // rising out of a planted mass, with no paving apron around it)
      const bedShrubMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.94,
        flatShading: true,
      });
      const bedGeo = new THREE.IcosahedronGeometry(1, 1);
      const bedColors = [0x27441f, 0x33552a, 0x1e3619, 0x3d5f2f, 0x2c4a22];
      const bedInst = new THREE.InstancedMesh(bedGeo, bedShrubMat, 58);
      const bedDummy = new THREE.Object3D();
      const bedColor = new THREE.Color();
      let bedSeed = 20260831;
      for (let i = 0; i < 58; i++) {
        bedSeed = (bedSeed * 1664525 + 1013904223) >>> 0;
        const r1 = bedSeed / 4294967296;
        bedSeed = (bedSeed * 1664525 + 1013904223) >>> 0;
        const r2 = bedSeed / 4294967296;
        bedSeed = (bedSeed * 1664525 + 1013904223) >>> 0;
        const r3 = bedSeed / 4294967296;
        const ang = r1 * Math.PI * 2;
        const rad = 2.0 + r2 * 2.9;
        const px = Math.cos(ang) * rad * 1.2;
        const pz = Math.sin(ang) * rad * 0.95;
        const taller = pz < -0.6 ? 0.32 : 0;
        const s = 0.5 + r3 * 0.45 + taller;
        bedDummy.position.set(px, 0.15 + s * 0.4, pz);
        bedDummy.rotation.set(r3 * 0.5, r1 * Math.PI, r2 * 0.5);
        bedDummy.scale.set(s * 1.2, s * 0.82, s * 1.05);
        bedDummy.updateMatrix();
        bedInst.setMatrixAt(i, bedDummy.matrix);
        bedColor.setHex(bedColors[i % bedColors.length]);
        bedInst.setColorAt(i, bedColor);
      }
      bedInst.instanceMatrix.needsUpdate = true;
      if (bedInst.instanceColor) bedInst.instanceColor.needsUpdate = true;
      bedInst.castShadow = true;
      bedInst.receiveShadow = true;
      group.add(bedInst);

      // Glossy fiberglass Sun God bird sculpture atop arch: outstretched painted wings,
      // red head, blue torso with concentric chest target and a gold sunburst crown.
      const blueMat = new THREE.MeshStandardMaterial({ color: 0x0b62d8, roughness: 0.18, metalness: 0.12 });
      const redMat = new THREE.MeshStandardMaterial({ color: 0xe21f1f, roughness: 0.18, metalness: 0.12 });
      const yellowMat = new THREE.MeshStandardMaterial({ color: 0xffcf1a, roughness: 0.2, metalness: 0.1 });
      const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf07a12, roughness: 0.2, metalness: 0.1 });
      const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf3f0e6, roughness: 0.28, metalness: 0.06 });
      const blackMat = new THREE.MeshStandardMaterial({ color: 0x101010, roughness: 0.3, metalness: 0.1 });
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xffc23a, roughness: 0.2, metalness: 0.92 });

      const birdGroup = new THREE.Group();
      birdGroup.position.set(0, 5.2, 0);

      // Legs planted on the arch crown
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 1.2, 10), blueMat);
        leg.position.set(side * 0.5, 0.6, 0);
        birdGroup.add(leg);
        const foot = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), yellowMat);
        foot.position.set(side * 0.5, 0.06, 0.12);
        foot.scale.set(1, 0.6, 1.25);
        birdGroup.add(foot);
      }

      // Torso
      const torso = new THREE.Mesh(new THREE.SphereGeometry(1.15, 16, 14), blueMat);
      torso.position.set(0, 1.95, 0);
      torso.scale.set(1.02, 1.3, 0.9);
      birdGroup.add(torso);

      // Painted chest target (black outline, then red / orange / yellow / white rings)
      const chestRing = (r: number, z: number, mat: THREE.Material) => {
        const disc = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), mat);
        disc.position.set(0, 2.05, z);
        disc.scale.set(1, 1, 0.18);
        birdGroup.add(disc);
      };
      chestRing(1.02, 0.74, blackMat);
      chestRing(0.95, 0.8, redMat);
      chestRing(0.72, 0.88, orangeMat);
      chestRing(0.5, 0.94, yellowMat);
      chestRing(0.22, 0.98, whiteMat);

      // Red head, yellow face, eye and hooked beak
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.78, 14, 12), redMat);
      head.position.set(0, 3.55, 0.18);
      birdGroup.add(head);

      const face = new THREE.Mesh(new THREE.SphereGeometry(0.58, 12, 10), yellowMat);
      face.position.set(0, 3.57, 0.62);
      face.scale.set(1, 1, 0.35);
      birdGroup.add(face);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), blackMat);
      eye.position.set(0, 3.72, 0.92);
      birdGroup.add(eye);

      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.95, 8), redMat);
      beak.rotation.x = Math.PI * 0.5;
      beak.position.set(0, 3.3, 1.05);
      birdGroup.add(beak);

      // Gold sunburst crown fanning above the head
      for (let i = 0; i < 13; i++) {
        const t = i / 12;
        const ang = THREE.MathUtils.degToRad(-88 + t * 176);
        const len = 1.7 + Math.cos((t - 0.5) * Math.PI) * 0.85;
        const ray = new THREE.Mesh(new THREE.ConeGeometry(0.18, len, 5), goldMat);
        const rr = 0.64 + len * 0.44;
        ray.position.set(Math.sin(ang) * rr, 3.66 + Math.cos(ang) * rr, 0.03);
        ray.rotation.z = -ang;
        birdGroup.add(ray);
      }

      // Sweeping painted wings with concentric oval motifs
      for (const side of [-1, 1]) {
        const wing = new THREE.Group();
        wing.position.set(side * 0.85, 2.45, 0);
        wing.rotation.z = side * 0.3;
        wing.rotation.y = side * -0.12;
        wing.scale.setScalar(1.15);

        const main = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), whiteMat);
        main.scale.set(2.2, 1.1, 0.3);
        main.position.set(side * 1.55, 0.1, 0);
        wing.add(main);

        const shoulder = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), blueMat);
        shoulder.scale.set(0.95, 1.0, 0.34);
        shoulder.position.set(side * 0.35, 0.05, 0.02);
        wing.add(shoulder);

        const outer = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), blueMat);
        outer.scale.set(1.2, 0.88, 0.32);
        outer.position.set(side * 3.2, 0.28, 0);
        wing.add(outer);

        const tip = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), redMat);
        tip.scale.set(0.85, 0.62, 0.3);
        tip.position.set(side * 4.0, 0.55, 0);
        wing.add(tip);

        const oval = (r: number, sx: number, sy: number, px: number, py: number, pz: number, mat: THREE.Material) => {
          const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat);
          m.scale.set(sx, sy, 0.1);
          m.position.set(side * px, py, pz);
          wing.add(m);
        };
        oval(1.12, 1.22, 0.8, 2.0, 0.16, 0.19, blackMat);
        oval(1.0, 1.15, 0.72, 2.0, 0.18, 0.23, orangeMat);
        oval(0.72, 1.05, 0.62, 2.0, 0.18, 0.27, redMat);
        oval(0.44, 1.0, 0.55, 2.0, 0.18, 0.31, blueMat);
        oval(0.2, 1.0, 0.5, 2.0, 0.18, 0.34, yellowMat);

        birdGroup.add(wing);
      }

      group.add(birdGroup);

      colliders.push({
        id: 'stuart_sun_god_arch',
        cx: wp.x,
        cy: groundY + 3.0,
        cz: wp.z,
        halfW: 2.9,
        halfH: 3.0,
        halfD: 1.5,
        rotY: -1.72,
        walkableTop: false,
        tag: 'sun_god',
      });
      break;
    }

    case 'bear': {
      // Profile fitted to the Stuart Collection's front and side photographs.
      // The installed sculpture is eight boulders and measures 23 ft 6 in (7.16 m) high.
      group.rotation.y = -0.62;
      const granite = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 });
      const rockProfile = [
        { name: 'torso', position: [0.35, 2.41, -0.37], radii: [2.12, 2.56, 1.66], rotation: [0.10, -0.11, 0.16], tint: 0xc8b18f, seed: 1 },
        { name: 'left_foot', position: [-1.67, 0.53, 1.29], radii: [1.12, 0.67, 1.13], rotation: [0.05, 0.18, 0.08], tint: 0xc1b39e, seed: 2 },
        { name: 'right_foot', position: [1.59, 0.70, 1.61], radii: [1.27, 0.83, 1.12], rotation: [-0.13, -0.27, -0.09], tint: 0xb6a284, seed: 3 },
        { name: 'left_arm', position: [-1.99, 2.57, 0.92], radii: [0.62, 1.84, 0.77], rotation: [-0.15, -0.14, -0.24], tint: 0xc5ad8b, seed: 4 },
        { name: 'right_arm', position: [1.10, 2.80, 1.52], radii: [0.79, 1.35, 0.79], rotation: [-0.56, 0.20, -0.58], tint: 0xc1ac8c, seed: 5 },
        { name: 'head', position: [0.15, 5.83, -0.18], radii: [1.51, 1.08, 1.17], rotation: [0.21, -0.16, -0.27], tint: 0xd1bfa4, seed: 6 },
        { name: 'left_ear', position: [-1.02, 6.72, -0.39], radii: [0.60, 0.46, 0.46], rotation: [0.34, 0.05, -0.20], tint: 0xc3ae90, seed: 7 },
        { name: 'right_ear', position: [1.46, 6.20, 0.25], radii: [0.51, 0.55, 0.48], rotation: [-0.17, 0.16, 0.08], tint: 0xbbab92, seed: 8 },
      ] as const;

      const axis = new THREE.Vector3();
      const normal = new THREE.Vector3();
      for (const rock of rockProfile) {
        const geometry = new THREE.IcosahedronGeometry(1, 8);
        const vertices = geometry.getAttribute('position');
        const colors = new Float32Array(vertices.count * 3);
        const baseColor = new THREE.Color(rock.tint);
        const shade = new THREE.Color();
        for (let i = 0; i < vertices.count; i++) {
          axis.fromBufferAttribute(vertices, i);
          const { x, y, z } = axis;
          const wave = Math.sin(5 * x + 3 * y + rock.seed) * Math.cos(4 * z - 2 * y);
          const seams = Math.sin(10 * x - 5 * y + 7 * z + rock.seed);
          const grain = Math.cos(38 * x + 61 * y - 45 * z);
          const radius = 1 + 0.095 * wave + 0.032 * seams + 0.012 * grain;
          // Slightly flattened facets sit beneath the finer fracture pattern.
          const edge = 0.84 + 0.16 * Math.max(Math.abs(x), Math.abs(y), Math.abs(z));
          vertices.setXYZ(i, x * radius / edge, y * radius / edge, z * radius / edge);
          shade.copy(baseColor).multiplyScalar(0.94 + 0.14 * wave + 0.07 * seams + 0.06 * grain);
          colors.set([shade.r, shade.g, shade.b], i * 3);
        }
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geometry.computeVertexNormals();
        const normals = geometry.getAttribute('normal');
        for (let i = 0; i < normals.count; i++) {
          axis.fromBufferAttribute(vertices, i).normalize();
          normal.fromBufferAttribute(normals, i).lerp(axis, 0.48).normalize();
          normals.setXYZ(i, normal.x, normal.y, normal.z);
        }
        const stone = new THREE.Mesh(geometry, granite);
        stone.name = `bear_${rock.name}`;
        const [x, y, z] = rock.position;
        const [width, height, depth] = rock.radii;
        const [pitch, yaw, roll] = rock.rotation;
        stone.position.set(x, y, z);
        stone.scale.set(width, height, depth);
        stone.rotation.set(pitch, yaw, roll);
        group.add(stone);
      }

      // Fit the photo proportions to the published height while sinking the feet
      // slightly below the lawn mesh so they meet uneven ground.
      group.updateMatrixWorld(true);
      const top = new THREE.Box3().setFromObject(group, true).max.y - groundY;
      const heightScale = 7.1628 / top;
      group.scale.y = heightScale;
      for (const rock of rockProfile) {
        const [x, y, z] = rock.position;
        const [width, height, depth] = rock.radii;
        // Smaller boxes stay inside the rounded outlines so players can walk between the paws.
        pushLocalCollider(colliders, `stuart_bear_${rock.name}`, wp.x, groundY, wp.z, group.rotation.y,
          x, y * heightScale, z, width * 0.75, height * heightScale * 0.82,
          depth * 0.77, rock.rotation[1], false, undefined, 'bear');
      }
      break;
    }

    case 'snake_path': {
      group.position.set(0, 0, 0);
      const graniteMat = new THREE.MeshStandardMaterial({
        color: 0x5c6168,
        roughness: 0.78,
        flatShading: true,
      });
      // Keep the book beside the upper approach, clear of the walking line.
      const bookGroup = new THREE.Group();
      bookGroup.position.set(70, sampleElevation(70, 8) + 0.35, 8);
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.7, 1.3), graniteMat);
      bookGroup.add(plinth);
      const leftPage = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.22, 1.05), graniteMat);
      leftPage.position.set(-0.4, 0.42, 0);
      leftPage.rotation.z = 0.2;
      bookGroup.add(leftPage);
      const rightPage = leftPage.clone();
      rightPage.position.x = 0.4;
      rightPage.rotation.z = -0.2;
      bookGroup.add(rightPage);
      group.add(bookGroup);

      break;
    }

    case 'lead_trees': {
      // Terry Allen's "Trees": 3 lead-clad eucalyptus trees near Mandeville / west of Geisel
      const leadMat = new THREE.MeshStandardMaterial({
        color: 0x777d84,
        roughness: 0.44,
        metalness: 0.76,
      });
      const offsets: Array<[number, number, number]> = [
        [0, 0, 15],
        [-7, 5, 17],
        [6, -6, 13.5],
      ];
      for (let i = 0; i < offsets.length; i++) {
        const [ox, oz, h] = offsets[i];
        const treeY = sampleElevation(wp.x + ox, wp.z + oz) - groundY;
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.36, h, 8),
          leadMat
        );
        trunk.position.set(ox, treeY + h * 0.5, oz);
        trunk.rotation.z = (i - 1) * 0.04;
        group.add(trunk);

        for (let b = 0; b < 3; b++) {
          const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.16, 4.8, 6), leadMat);
          branch.position.set(ox + Math.cos(b * 2.1) * 1.1, treeY + h - 1.5, oz + Math.sin(b * 2.1) * 1.1);
          branch.rotation.z = Math.cos(b * 2.1) * 0.52;
          branch.rotation.x = Math.sin(b * 2.1) * 0.52;
          group.add(branch);
        }

        colliders.push({
          id: `stuart_lead_tree_${i}`,
          cx: wp.x + ox,
          cy: groundY + treeY + 3,
          cz: wp.z + oz,
          halfW: 0.4,
          halfH: 3,
          halfD: 0.4,
          rotY: 0,
          walkableTop: false,
          tag: 'lead_trees',
        });
      }
      break;
    }

    case 'violet_v': {
      // Robert Irwin's "Two Running Violet V Forms": tall violet steel-mesh fences in eucalyptus grove
      const poleMat = new THREE.MeshStandardMaterial({
        color: 0x7b8188, metalness: 0.65, roughness: 0.4,
      });
      const panelW = 14;
      const panelH = 4.9;
      const wirePoints: number[] = [];
      for (const slope of [-1, 1]) {
        for (let offset = -panelH; offset < panelW + panelH; offset += 0.24) {
          const t0 = Math.max(0, slope > 0 ? -offset : offset - panelW);
          const t1 = Math.min(panelH, slope > 0 ? panelW - offset : offset);
          if (t1 <= t0) continue;
          wirePoints.push(offset + slope * t0 - panelW / 2, t0, 0,
            offset + slope * t1 - panelW / 2, t1, 0);
        }
      }
      const wire = new THREE.BufferGeometry();
      wire.setAttribute('position', new THREE.Float32BufferAttribute(wirePoints, 3));
      const wireMat = new THREE.LineBasicMaterial({ color: 0x584085, transparent: true, opacity: 0.53 });
      const poleGeometry = new THREE.CylinderGeometry(0.085, 0.11, 7.6, 7);
      const turn = 0.42;
      for (const idx of [0, 1]) {
        const form = new THREE.Group();
        form.position.set(idx * 16 - 8, 0, idx * 10 - 5);
        form.rotation.y = idx === 0 ? 0.35 : -0.45;
        for (const arm of [-1, 1]) {
          const panel = new THREE.LineSegments(wire, wireMat);
          panel.position.set(arm * panelW / 2 * Math.cos(turn), 2.7, -panelW / 2 * Math.sin(turn));
          panel.rotation.y = arm * turn;
          form.add(panel);
        }
        for (const lateral of [-14, -7, 0, 7, 14]) {
          const pole = new THREE.Mesh(poleGeometry, poleMat);
          pole.position.set(lateral * Math.cos(turn), 3.8, -Math.abs(lateral) * Math.sin(turn));
          form.add(pole);
        }
        group.add(form);
      }
      break;
    }

    case 'fallen_star':
      // Fallen Star is built integrally atop Jacobs Hall (jacobs_fallen_star)
      break;
  }

  enableShadows(group, true, true);
  return { group, colliders, emissiveMaterials, animatedCallbacks };
}

/** Dispatches landmark buildings to their dedicated 1:1 architectural builders */
export function buildLandmarkBuilding(
  spec: BuildingSpec,
  baseY: number,
  textures: UcsdTextureSet
): LandmarkBuildResult | null {
  switch (spec.landmarkKind) {
    case 'geisel':
      return buildGeiselLibrary(spec, baseY, textures);
    case 'rimac':
      return buildRimacArena(spec, baseY, textures);
    case 'jacobs_fallen_star':
      return buildJacobsWithFallenStar(spec, baseY, textures);
    case 'epstein_amphitheater':
      return buildEpsteinAmphitheater(spec, baseY, textures);
    case 'trolley_station':
      return buildTrolleyStation(spec, baseY);
    case 'york_arcade':
      return buildYorkHall(spec, baseY, textures);
    case 'galbraith':
      return buildGalbraithHall(spec, baseY, textures);
    default:
      return null;
  }
}
