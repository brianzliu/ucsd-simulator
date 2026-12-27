import * as THREE from 'three';
import type { BuildingSpec, GeoCoord } from '../types/world';
import { geoToWorld, worldToGeo } from './projection';
import { sampleElevation } from './terrain';
import { CMRR_FOOTPRINT_XZ, HDSI_FOOTPRINT_XZ } from './warrenResearchFootprints';

const HDSI = 'osm_literature_31842826';
const CMRR = 'osm_center_for_magnetic_recording_resear_31817156';
const POWELL_LAB = 'osm_charles_lee_powell_structural_system_31810880';
const WARREN_HALL = 'warren_hall';
const PFBH = 'osm_powell_focht_bioengineering_hall_31816451';
const CSE = 'cse_ebu3b';
const ENG_II = 'osm_engineering_ii_8818427';
const ATKINSON = 'atkinson_hall';
const POWELL_SHED = 'osm_bldg_443089775';
const WARREN_PUMP_HOUSE = 'osm_bldg_1126576593';

const entries = {
  [HDSI]: { x: 350.1, z: 53.15, yaw: -Math.PI / 2, label: 'Halıcıoğlu Data Science Institute Entrance' },
  [CMRR]: { x: 219.4, z: 33.6, yaw: Math.PI, label: 'Center for Memory and Recording Research Entrance' },
};

export function isWarrenResearchBuilding(id: string): boolean {
  return id === HDSI || id === CMRR || id === POWELL_LAB || id === WARREN_HALL;
}

function geographicRing(ring: readonly (readonly [number, number])[]): GeoCoord[] {
  return ring.map(([x, z]) => worldToGeo(x, z));
}

export const WARREN_HALL_COURTYARD_HOLE: GeoCoord[] = geographicRing([
  [314.8, 46.2],
  [326.8, 46.2],
  [326.8, 73.2],
  [314.8, 73.2],
]);

export function buildingCourtyardHole(id: string): GeoCoord[] | undefined {
  return id === WARREN_HALL ? WARREN_HALL_COURTYARD_HOLE : undefined;
}

/** Main doors in world metres, facing outdoors at `yaw`, matched to the authored entrances. */
const DOORS: Record<string, { x: number; z: number; yaw: number; label?: string }> = {
  [CSE]: { x: 362.3, z: -83.8, yaw: -1.28, label: 'CSE Main Entrance' },
  [ATKINSON]: { x: 296.4, z: -138.3, yaw: 0.63 },
  osm_franklin_antonio_hall_918376054: { x: 260.2, z: -234.3, yaw: 0 },
  [PFBH]: { x: 320.4, z: -62.3, yaw: Math.PI / 2 },
  canyonview_aquatics: { x: 561.5, z: 62.5, yaw: Math.PI / 2, label: 'Canyonview Front Desk' },
  osm_science_and_engineering_research_fac_31818367: { x: 271.1, z: 178.75, yaw: 0.163 },
  sme_building: { x: 450.5, z: 157, yaw: 0.05, label: 'SME Court Entrance' },
  osm_design_innovation_building_768694090: { x: 481.6, z: 205.4, yaw: -1.28 },
  [ENG_II]: { x: 368.6, z: -0.6, yaw: -Math.PI / 2, label: 'Engineering II Portal' },
  osm_high_bay_physics_31817888: { x: 311.6, z: 177.2, yaw: 0, label: 'High Bay Physics Entrance' },
  [WARREN_HALL]: { x: 296.1, z: 28.7, yaw: Math.PI },
  [POWELL_LAB]: { x: 251.3, z: 74.4, yaw: 0, label: 'Powell Lab High-Bay Door' },
};

/** Campus LiDAR extrusion heights for buildings whose catalog entry was an estimate. */
const SURVEYED_HEIGHTS: Record<string, { height: number; stories: number }> = {
  [ATKINSON]: { height: 29.87, stories: 7 },
  sme_building: { height: 17.07, stories: 4 },
};

export function updateWarrenResearchBuilding(source: BuildingSpec): BuildingSpec {
  const surveyed = SURVEYED_HEIGHTS[source.id];
  const spec = describeWarrenBuilding(surveyed ? { ...source, ...surveyed, heightSource: 'ucsd_lidar' } : source);
  const door = DOORS[spec.id];
  if (!door) return spec;
  const center = geoToWorld(spec.coord);
  const turn = spec.rotationDeg * Math.PI / 180;
  const [dx, dz] = [door.x - center.x, door.z - center.z];
  return {
    ...spec,
    doorPortals: spec.doorPortals.map((portal, i) => i ? portal : {
      ...portal,
      label: door.label ?? portal.label,
      localOffset: [dx * Math.cos(turn) - dz * Math.sin(turn), 0, dx * Math.sin(turn) + dz * Math.cos(turn)],
      facingYawRad: door.yaw - turn,
    }),
  };
}

function describeWarrenBuilding(spec: BuildingSpec): BuildingSpec {
  if (spec.id === POWELL_LAB) {
    return {
      ...spec,
      name: 'Charles Lee Powell Structural Systems Laboratory',
      shortName: 'Powell Lab',
      district: 'warren',
      // Photo-fitted height: the 60-ft high-bay testing hall stands taller than CMRR (12.8 m)
      // and HDSI (17.07 m); the survey extrusion catalog recorded only the 2-level annex (8.53 m).
      height: 18.8,
      stories: 5,
      style: 'brutalist',
      primaryColor: 0xbdb8af,
      accentColor: 0x7d3d30,
      glassColor: 0x3b2f2a,
      roofColor: 0xb7b3aa,
      roofKind: 'gravel',
      omitGenericRoofEquipment: true,
      hasSolarArray: false,
      mapLandmark: true,
      description: 'High-bay structural engineering lab crowned by Bruce Nauman’s neon Vices and Virtues.',
    };
  }

  if (spec.id === WARREN_HALL) {
    return {
      ...spec,
      // Campus LiDAR extrusion catalog, facility 6172 (2 levels, 28 ft).
      height: 8.53,
      heightSource: 'ucsd_lidar',
      stories: 2,
      style: 'brutalist',
      primaryColor: 0xd0cbc1,
      accentColor: 0x9b5742,
      glassColor: 0x353b40,
      roofColor: 0xc8c8c4,
      roofKind: 'gravel',
      omitGenericRoofEquipment: true,
      hasSolarArray: false,
      mapLandmark: true,
    };
  }

  if (spec.id === PFBH) {
    return {
      ...spec,
      style: 'brutalist',
      primaryColor: 0xdcdad2,
      accentColor: 0x959ea3,
      glassColor: 0x567788,
      roofColor: 0xcac8c0,
      roofKind: 'gravel',
      hasSolarArray: true,
    };
  }

  if (spec.id === CSE) {
    return {
      ...spec,
      height: 17.07,
      heightSource: 'ucsd_lidar',
      style: 'brutalist',
      primaryColor: 0xdbd7cd,
      accentColor: 0x8c877e,
      glassColor: 0x4b6c7e,
      roofColor: 0xcac7bf,
      roofKind: 'gravel',
      hasSolarArray: true,
    };
  }

  if (spec.id === ENG_II) {
    return {
      ...spec,
      style: 'brutalist',
      primaryColor: 0xdddad2,
      accentColor: 0xa2805e,
      glassColor: 0x4f7182,
      roofColor: 0xcbc9c1,
      roofKind: 'gravel',
    };
  }

  if (spec.id === ATKINSON) {
    return {
      ...spec,
      style: 'brutalist',
      primaryColor: 0xe0e2e4,
      accentColor: 0x738490,
      glassColor: 0x5d8299,
      roofColor: 0xcbcdcf,
      roofKind: 'gravel',
    };
  }

  if (spec.id === POWELL_SHED || spec.id === WARREN_PUMP_HOUSE) {
    return {
      ...spec,
      name: spec.id === WARREN_PUMP_HOUSE ? 'Warren Pump House' : 'Powell Lab Service Annex',
      style: 'brutalist',
      stories: 1,
      primaryColor: 0xd2cdc3,
      accentColor: 0x8c4737,
      glassColor: 0x3b444a,
      roofColor: 0xcac6be,
      roofKind: 'gravel',
      omitGenericRoofEquipment: true,
    };
  }

  if (spec.id !== HDSI && spec.id !== CMRR) return spec;
  const isHdsi = spec.id === HDSI;
  const entry = entries[spec.id];
  const center = geoToWorld(spec.coord);
  return {
    ...spec,
    name: isHdsi ? 'Halıcıoğlu Data Science Institute' : 'Center for Memory and Recording Research',
    shortName: isHdsi ? 'HDSI' : 'CMRR',
    district: 'warren',
    rotationDeg: 0,
    width: isHdsi ? 42.6 : 67.6,
    depth: isHdsi ? 71.2 : 59.4,
    // Campus LiDAR extrusion catalog, facilities 6173 and 6129.
    height: isHdsi ? 17.07 : 12.8,
    heightSource: 'ucsd_lidar',
    stories: isHdsi ? 4 : 3,
    style: 'brutalist',
    primaryColor: isHdsi ? 0xf2f0ea : 0xd8d3c9,
    accentColor: isHdsi ? 0xdad7cf : 0xe3dfd6,
    glassColor: isHdsi ? 0x2f3b44 : 0x354448,
    footprint: geographicRing(isHdsi ? HDSI_FOOTPRINT_XZ : CMRR_FOOTPRINT_XZ),
    omitGenericRoofEquipment: true,
    mapLandmark: true,
    hasSolarArray: false,
    roofColor: isHdsi ? 0xdad8d2 : 0x764838,
    roofKind: isHdsi ? 'gravel' : 'membrane',
    doorPortals: spec.doorPortals.slice(0, 1).map((portal) => ({
      ...portal,
      label: entry.label,
      localOffset: [entry.x - center.x, 0, entry.z - center.z],
      facingYawRad: entry.yaw,
    })),
    description: isHdsi
      ? 'The former Literature Building on Matthews Lane, renovated for the Halıcıoğlu Data Science Institute.'
      : 'Terraced concrete research building facing Warren Mall.',
  };
}

export const CMRR_BASE_HEIGHT = 4.15;

// The lower perimeter follows the ground-level survey. Upper setbacks follow
// the NAIP roof edges and stepped profiles in UC San Diego's CMRR photographs.
export function cmrrUpperTiers(id: string) {
  if (id !== CMRR) return [];
  return [
    { x0: 205.8, x1: 232.8, z0: 35.5, z1: 44.8, base: 4.15, top: 8.4 },
    { x0: 211.0, x1: 218.9, z0: 44.8, z1: 62.2, base: 4.15, top: 6.8 },
    { x0: 181.2, x1: 221.3, z0: 62.2, z1: 82.8, base: 4.15, top: 7.05 },
    { x0: 186.4, x1: 217.4, z0: 64.1, z1: 81.3, base: 7.05, top: 9.85 },
    { x0: 189.4, x1: 212.8, z0: 65.6, z1: 79.8, base: 9.85, top: 12.8 },
  ].map(({ x0, x1, z0, z1, base, top }) => ({
    footprint: geographicRing([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]),
    base,
    height: top - base,
  }));
}

export function warrenResearchGroundHeight(spec: BuildingSpec): number {
  return spec.id === CMRR ? CMRR_BASE_HEIGHT : spec.height;
}

function addLettering(
  group: THREE.Group,
  words: string,
  color: string,
  width: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
  height = 0.64,
  font = '600 51px Arial, sans-serif',
): void {
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = color;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(words, 512, 48, 1000);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: texture, alphaTest: 0.25, transparent: true }),
  );
  sign.position.set(x, y, z);
  sign.rotation.y = yaw;
  group.add(sign);
}

/** Paired glowing neon words for Bruce Nauman's Vices and Virtues frieze on Powell Lab. */
function addNaumanNeonFrieze(
  group: THREE.Group,
  virtue: string,
  vice: string,
  virtueColor: string,
  viceColor: string,
  width: number,
  height: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
): void {
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Underlying vice in warm pink/coral neon outline
  ctx.font = '700 84px Arial, sans-serif';
  ctx.lineWidth = 4;
  ctx.strokeStyle = viceColor;
  ctx.strokeText(vice, 512, 64, 960);

  // Superimposed virtue in crisp cyan/white neon stroke
  ctx.strokeStyle = virtueColor;
  ctx.lineWidth = 4;
  ctx.strokeText(virtue, 512, 64, 960);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({
    map: texture,
    emissiveMap: texture,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.72,
    transparent: true,
    alphaTest: 0.12,
    roughness: 0.35,
  });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  panel.position.set(x, y, z);
  panel.rotation.y = yaw;
  group.add(panel);
}

export function addWarrenResearchFacade(
  group: THREE.Group,
  spec: BuildingSpec,
  perimeter: readonly { x: number; z: number }[],
  glass: THREE.Material,
  concrete: THREE.Material,
  tier: boolean,
): void {
  if (!isWarrenResearchBuilding(spec.id)) return;

  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const boxes = new Map<THREE.Material, THREE.Matrix4[]>();
  const transform = new THREE.Object3D();
  function box(
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    yaw = 0,
  ) {
    transform.position.set(x, y, z);
    transform.scale.set(width, height, depth);
    transform.rotation.set(0, yaw, 0);
    transform.updateMatrix();
    const instances = boxes.get(material) ?? [];
    instances.push(transform.matrix.clone());
    boxes.set(material, instances);
  }

  function rotatedBox(
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    rx: number,
    ry: number,
    rz = 0,
  ) {
    transform.position.set(x, y, z);
    transform.scale.set(width, height, depth);
    transform.rotation.set(rx, ry, rz);
    transform.updateMatrix();
    const instances = boxes.get(material) ?? [];
    instances.push(transform.matrix.clone());
    boxes.set(material, instances);
  }

  // ==================== 1. POWELL STRUCTURAL SYSTEMS LAB ====================
  if (spec.id === POWELL_LAB) {
    const steel = new THREE.MeshStandardMaterial({ color: 0xa34f3c, roughness: 0.54, metalness: 0.18 });
    const friezeBack = new THREE.MeshStandardMaterial({ color: 0x332b29, roughness: 0.68, metalness: 0.15 });
    const bronzeGlass = new THREE.MeshStandardMaterial({
      color: 0x765e54,
      roughness: 0.22,
      metalness: 0.25,
      emissive: new THREE.Color(0x342923),
      emissiveIntensity: 0.42,
    });
    const roofEquip = new THREE.MeshStandardMaterial({ color: 0xcac5bc, roughness: 0.85 });
    const solarMat = new THREE.MeshStandardMaterial({ color: 0x1b2d49, roughness: 0.24, metalness: 0.65 });
    const h = spec.height;
    const friezeBot = h - 2.95;
    const friezeTop = h - 0.65;
    const friezeMid = (friezeBot + friezeTop) * 0.5;
    const friezeH = friezeTop - friezeBot;

    for (const [index, start] of perimeter.entries()) {
      const end = perimeter[(index + 1) % perimeter.length];
      const dx = end.x - start.x;
      const dz = end.z - start.z;
      const length = Math.hypot(dx, dz);
      if (length < 1.2) continue;
      const nx = -dz / length;
      const nz = dx / length;
      const yaw = Math.atan2(nx, nz);
      const midX = (start.x + end.x) * 0.5;
      const midZ = (start.z + end.z) * 0.5;

      // Top rust-red steel roof beam & lower frieze divider beam
      box(steel, midX + nx * 0.16, h - 0.32, midZ + nz * 0.16, length + 0.32, 0.72, 0.34, yaw);
      box(steel, midX + nx * 0.12, friezeBot - 0.1, midZ + nz * 0.12, length + 0.22, 0.22, 0.26, yaw);
      // Dark frieze ribbon beneath the roof beam
      box(friezeBack, midX + nx * 0.05, friezeMid, midZ + nz * 0.05, length, friezeH, 0.12, yaw);

      // Corner & bay vertical rust-red steel I-beam pilasters
      const bays = length > 30 ? 4 : length > 18 ? 3 : length > 10 ? 2 : 1;
      for (let b = 0; b <= bays; b++) {
        const t = b / bays - 0.5;
        const px = midX + dx * t + nx * 0.14;
        const pz = midZ + dz * t + nz * 0.14;
        box(steel, px, h * 0.5, pz, 0.34, h, 0.3, yaw);
      }

      // Vertical glazing mullions inside the frieze
      const friezeCols = Math.max(2, Math.round(length / 2.2));
      for (let c = 1; c < friezeCols; c++) {
        const t = c / friezeCols - 0.5;
        box(steel, midX + dx * t + nx * 0.1, friezeMid, midZ + dz * t + nz * 0.1, 0.08, friezeH, 0.1, yaw);
      }

      // North facade (outward normal -Z): wide bronze curtain glass spanning the entire north bay
      if (nz < -0.7 && length > 12) {
        const glassW = length - 0.5;
        const gx = midX;
        const gz = midZ;
        const gh = friezeBot - 0.35;
        const gy = 0.35 + gh * 0.5;
        box(bronzeGlass, gx + nx * 0.06, gy, gz + nz * 0.06, glassW, gh, 0.14, yaw);
        for (let c = 1; c < 6; c++) {
          const u = (c / 6 - 0.5) * glassW;
          box(steel, gx + (dx / length) * u + nx * 0.12, gy, gz + (dz / length) * u + nz * 0.12, 0.08, gh, 0.12, yaw);
        }
        for (let r = 1; r < 9; r++) {
          box(steel, gx + nx * 0.12, 0.35 + (r / 9) * gh, gz + nz * 0.12, glassW, 0.08, 0.12, yaw);
        }
        addNaumanNeonFrieze(
          group,
          'FORTITUDE',
          'ANGER',
          '#a6e3f5',
          '#f2b6a0',
          length * 0.88,
          friezeH * 0.88,
          midX + nx * 0.25,
          friezeMid,
          midZ + nz * 0.25,
          yaw,
        );
      }

      // West facade (outward normal -X): northernmost bay (min Z) bronze glass strip + Nauman words
      if (nx < -0.7 && length > 30) {
        const bayLen = length / 4;
        // Pick whichever end of the segment has smaller Z (northernmost bay next to NW corner)
        const northDir = dz < 0 ? 1 : -1;
        const bayShift = northDir * 0.375 * length;
        const gx = midX + (dx / length) * bayShift;
        const gz = midZ + (dz / length) * bayShift;
        const gh = friezeBot - 0.35;
        const gy = 0.35 + gh * 0.5;
        box(bronzeGlass, gx + nx * 0.06, gy, gz + nz * 0.06, bayLen - 0.34, gh, 0.14, yaw);
        for (let c = 1; c < 3; c++) {
          const u = (c / 3 - 0.5) * (bayLen - 0.34);
          box(steel, gx + (dx / length) * u + nx * 0.12, gy, gz + (dz / length) * u + nz * 0.12, 0.08, gh, 0.12, yaw);
        }
        for (let r = 1; r < 9; r++) {
          box(steel, gx + nx * 0.12, 0.35 + (r / 9) * gh, gz + nz * 0.12, bayLen - 0.34, 0.08, 0.12, yaw);
        }

        // Photo 0 reading left-to-right (North -> South along West wall): FAITH/LUST, HOPE/ENVY, CHARITY/SLOTH
        const pairs: Array<[number, string, string, string, string]> = [
          [0.14, 'FAITH', 'LUST', '#b2e4f4', '#f4c09e'],
          [-0.12, 'HOPE', 'ENVY', '#f7f4dc', '#ef9c88'],
          [-0.37, 'CHARITY', 'SLOTH', '#b8e8f5', '#f2b8a4'],
        ];
        for (const [northFrac, virtue, vice, vc, vic] of pairs) {
          const frac = northDir * northFrac;
          addNaumanNeonFrieze(
            group,
            virtue,
            vice,
            vc,
            vic,
            bayLen * 1.05,
            friezeH * 0.88,
            midX + dx * frac + nx * 0.25,
            friezeMid,
            midZ + dz * frac + nz * 0.25,
            yaw,
          );
        }
        const signFrac = northDir * 0.14;
        addLettering(
          group,
          'Charles Lee Powell',
          '#2f2c29',
          5.2,
          midX + dx * signFrac + nx * 0.16,
          4.1,
          midZ + dz * signFrac + nz * 0.16,
          yaw,
          0.52,
          '600 44px Arial, sans-serif',
        );
        addLettering(
          group,
          'Laboratory',
          '#2f2c29',
          5.2,
          midX + dx * signFrac + nx * 0.16,
          3.48,
          midZ + dz * signFrac + nz * 0.16,
          yaw,
          0.52,
          '600 44px Arial, sans-serif',
        );
      }

      // East main/annex facades
      if (nx > 0.7 && length > 20) {
        addNaumanNeonFrieze(
          group,
          'JUSTICE   PRUDENCE',
          'AVARICE   PRIDE',
          '#b4e6f5',
          '#f2b6a0',
          length * 0.84,
          friezeH * 0.88,
          midX + nx * 0.19,
          friezeMid,
          midZ + nz * 0.19,
          yaw,
        );
      }

      // South facade (outward normal +Z): high-bay recessed steel portal & service bay
      if (nz > 0.7 && length > 12) {
        box(steel, midX + nx * 0.12, 3.8, midZ + nz * 0.12, 7.2, 7.6, 0.35, yaw);
        box(bronzeGlass, midX + nx * 0.22, 3.6, midZ + nz * 0.22, 6.2, 6.8, 0.18, yaw);
        addNaumanNeonFrieze(
          group,
          'TEMPERANCE',
          'GLUTTONY',
          '#b4e6f5',
          '#f2b6a0',
          length * 0.86,
          friezeH * 0.88,
          midX + nx * 0.19,
          friezeMid,
          midZ + nz * 0.19,
          yaw,
        );
      }
    }

    // Two banks of tilted rooftop solar panels on the north half + south mechanical curb
    for (const zOff of [-12.5, -7.2]) {
      rotatedBox(solarMat, -1.0, h + 0.48, zOff, 11.2, 0.16, 4.2, 0.22, 0);
    }
    box(roofEquip, -3.0, h + 0.9, 9.5, 6.4, 1.8, 7.8);

    for (const [material, matrices] of boxes) {
      const batch = new THREE.InstancedMesh(geometry, material, matrices.length);
      matrices.forEach((matrix, index) => batch.setMatrixAt(index, matrix));
      group.add(batch);
    }
    return;
  }

  // ==================== 2. WARREN LECTURE HALL (WLH) ====================
  if (spec.id === WARREN_HALL) {
    const wallTrim = new THREE.MeshStandardMaterial({ color: 0xd9d4ca, roughness: 0.88 });
    const terracotta = new THREE.MeshStandardMaterial({ color: 0x9b5742, roughness: 0.82 });
    const darkRecess = new THREE.MeshStandardMaterial({ color: 0x2a2e33, roughness: 0.42, metalness: 0.24 });
    const roofUnit = new THREE.MeshStandardMaterial({ color: 0xd4d0c7, roughness: 0.86 });
    const h = spec.height; // 8.53 m

    for (const [index, start] of perimeter.entries()) {
      const end = perimeter[(index + 1) % perimeter.length];
      const dx = end.x - start.x;
      const dz = end.z - start.z;
      const length = Math.hypot(dx, dz);
      if (length < 2.2) continue;
      const nx = -dz / length;
      const nz = dx / length;
      const yaw = Math.atan2(nx, nz);
      const midX = (start.x + end.x) * 0.5;
      const midZ = (start.z + end.z) * 0.5;

      // Crisp pale concrete parapet coping at roofline
      box(wallTrim, midX + nx * 0.08, h + 0.16, midZ + nz * 0.08, length + 0.12, 0.36, 0.22, yaw);

      // Ground-floor recessed arcade glazing & 2nd-floor narrow horizontal concrete eyebrow + window slit
      const bayLen = Math.max(2.0, length - 1.8);
      box(darkRecess, midX + nx * 0.05, 1.85, midZ + nz * 0.05, bayLen, 2.1, 0.12, yaw);
      box(wallTrim, midX + nx * 0.18, 3.45, midZ + nz * 0.18, length, 0.45, 0.36, yaw);
      box(darkRecess, midX + nx * 0.05, 5.85, midZ + nz * 0.05, bayLen, 0.95, 0.1, yaw);
      box(wallTrim, midX + nx * 0.16, 6.55, midZ + nz * 0.16, length, 0.32, 0.32, yaw);

      // Vertical concrete pilasters dividing bays
      const piers = Math.max(2, Math.floor(length / 7.5));
      for (let p = 0; p <= piers; p++) {
        const t = p / piers - 0.5;
        box(wallTrim, midX + dx * t + nx * 0.1, h * 0.5, midZ + dz * t + nz * 0.1, 0.42, h, 0.24, yaw);
      }

      // Warm terracotta accent bands at the north & south recessed entry bays (matching Photos 4 & 5)
      if ((nz < -0.7 || nz > 0.7) && length > 14) {
        box(terracotta, midX + nx * 0.09, 2.2, midZ + nz * 0.09, Math.min(8.5, length * 0.34), 2.8, 0.14, yaw);
      }
    }

    // Terracotta inner courtyard walls & stepped upper roof parapet bays (WLH center = ~307.5, 64.1)
    const cx = group.position.x;
    const cz = group.position.z;
    for (const [wx, wz, bw, bd] of [
      [314.8, 59.7, 0.3, 27.0],
      [326.8, 59.7, 0.3, 27.0],
      [320.8, 46.2, 12.0, 0.3],
      [320.8, 73.2, 12.0, 0.3],
    ]) {
      box(terracotta, wx - cx, h * 0.48, wz - cz, bw, h * 0.92, bd);
    }

    // Distinct stepped roof dividers & scattered low mechanical units matching aerial photos
    for (const [rx, rz, bw, bd, bh] of [
      [294, 46, 18, 0.45, 0.7],
      [296, 74, 22, 0.45, 0.7],
      [308, 60, 0.45, 36, 0.7],
      [289, 58, 7.2, 6.2, 1.3],
      [304, 41, 6.4, 5.2, 1.2],
      [333, 38, 5.4, 5.4, 1.1],
      [318, 94, 8.2, 4.8, 1.1],
    ]) {
      box(roofUnit, rx - cx, h + bh * 0.5, rz - cz, bw, bh, bd);
    }

    for (const [material, matrices] of boxes) {
      const batch = new THREE.InstancedMesh(geometry, material, matrices.length);
      matrices.forEach((matrix, index) => batch.setMatrixAt(index, matrix));
      group.add(batch);
    }
    return;
  }

  // ==================== 3. HDSI & CMRR ====================
  const isHdsi = spec.id === HDSI;
  const entry = entries[spec.id as keyof typeof entries];
  const frame = new THREE.MeshStandardMaterial({
    color: isHdsi ? 0xf2f0ea : 0x696863,
    roughness: isHdsi ? 0.82 : 0.71,
  });
  const deepGlass = new THREE.MeshStandardMaterial({
    color: isHdsi ? 0x262f37 : 0x354448,
    roughness: 0.24,
    metalness: 0.42,
  });
  const cap = new THREE.MeshStandardMaterial({ color: isHdsi ? 0x507d83 : 0x9b644d, roughness: 0.78 });
  const terracotta = new THREE.MeshStandardMaterial({ color: 0xb77d5c, roughness: 0.84 });

  if (isHdsi) {
    // HDSI (Photos 4 & 5): bold continuous white balcony slab spandrels over dark shadowed loggias
    const bands = [1.85, 5.65, 9.55, 13.45];
    const slabs = [3.78, 7.65, 11.55, 15.45, 17.15];
    for (const [index, start] of perimeter.entries()) {
      const end = perimeter[(index + 1) % perimeter.length];
      const dx = end.x - start.x;
      const dz = end.z - start.z;
      const length = Math.hypot(dx, dz);
      if (length < 2.2) continue;
      const nx = -dz / length;
      const nz = dx / length;
      const yaw = Math.atan2(nx, nz);
      const midX = (start.x + end.x) * 0.5;
      const midZ = (start.z + end.z) * 0.5;

      for (const y of bands) {
        const byEntry = Math.hypot(midX + group.position.x - entry.x, midZ + group.position.z - entry.z) < 4.5 && y <= 5.65;
        if (byEntry) continue;
        box(deepGlass, midX + nx * 0.05, y, midZ + nz * 0.05, Math.max(1.2, length - 0.8), 1.95, 0.1, yaw);
        const mullions = Math.max(2, Math.floor(length / 4.2));
        for (let m = 0; m <= mullions; m++) {
          const u = (m / mullions - 0.5) * Math.max(1.2, length - 0.8);
          box(frame, midX + (dx / length) * u + nx * 0.14, y, midZ + (dz / length) * u + nz * 0.14, 0.22, 2.05, 0.22, yaw);
        }
      }
      for (const sy of slabs) {
        box(frame, midX + nx * 0.24, sy, midZ + nz * 0.24, length + 0.38, 0.52, 0.54, yaw);
      }
    }

    // Tall central stair/elevator core tower & rooftop HVAC (Photo 5)
    const cx = group.position.x;
    const cz = group.position.z;
    box(frame, 359.0 - cx, 18.2, 61.5 - cz, 9.2, 2.3, 11.4);
    box(frame, 366.0 - cx, 17.7, 74.0 - cz, 6.2, 1.3, 8.2);
    addLettering(
      group,
      'HDSI',
      '#2d343b',
      5.2,
      363.75 - cx,
      16.2,
      61.5 - cz,
      Math.PI / 2,
      1.1,
      '700 72px Arial, sans-serif',
    );
  } else {
    // CMRR
    const bands = tier ? [0.7] : [1.3];
    for (const [index, start] of perimeter.entries()) {
      const end = perimeter[(index + 1) % perimeter.length];
      const dx = end.x - start.x;
      const dz = end.z - start.z;
      const length = Math.hypot(dx, dz);
      if (length < 5.3) continue;
      const nx = -dz / length;
      const nz = dx / length;
      const yaw = Math.atan2(nx, nz);
      const midX = (start.x + end.x) * 0.5;
      const midZ = (start.z + end.z) * 0.5;
      const width = length - 1.25;
      const byEntry = !tier && Math.hypot(midX + group.position.x - entry.x, midZ + group.position.z - entry.z) < 4.0;
      for (const y of bands) {
        if (byEntry) continue;
        const h = 0.72;
        box(frame, midX + nx * 0.036, y, midZ + nz * 0.036, width + 0.12, h + 0.13, 0.075, yaw);
        box(glass, midX + nx * 0.093, y, midZ + nz * 0.093, width, h, 0.06, yaw);
        const mullions = Math.ceil(width / 2.1);
        for (let mullion = 1; mullion < mullions; mullion++) {
          const distance = ((mullion / mullions) - 0.5) * width;
          box(frame, midX + nx * 0.137 + distance * dx / length, y,
            midZ + nz * 0.137 + distance * dz / length, 0.047, h, 0.055, yaw);
        }
      }
    }
  }

  if (!tier && entry) {
    const x = entry.x - group.position.x;
    const z = entry.z - group.position.z;
    const n = Math.sign(Math.sin(entry.yaw)) || 1;
    const base = sampleElevation(entry.x + n, entry.z) - group.position.y;
    const face = n * Math.PI / 2;
    const width = isHdsi ? 4.25 : 3.4;
    const doorHeight = isHdsi ? 2.48 : 2.28;
    const transom = isHdsi ? 3.1 : 0.52;
    box(frame, x + n * 0.04, base + (doorHeight + transom) / 2, z, width + 0.24, doorHeight + transom, 0.12, face);
    box(glass, x + n * 0.13, base + (doorHeight + transom) / 2, z, width, doorHeight + transom - 0.14, 0.08, face);
    for (const u of [-0.5, -0.25, 0, 0.25, 0.5]) {
      box(frame, x + n * 0.18, base + (doorHeight + transom) / 2, z + width * u,
        0.075, doorHeight + transom, 0.09, face);
    }
    box(frame, x + n * 0.18, base + doorHeight, z, width, 0.09, 0.1, face);
    for (const u of [-0.14, 0.14]) {
      box(frame, x + n * 0.25, base + 1.02, z + u, 0.06, 0.39, 0.09, face);
    }
    if (isHdsi) {
      box(concrete, x + n * 0.54, base + 5.68, z, width + 0.45, 0.33, 1.26, face);
      box(cap, x + n * 0.55, base + 5.48, z, width + 0.28, 0.08, 1.18, face);
      box(cap, x + n * 0.20, base + 2.76, z, width + 0.08, 0.52, 0.18, face);
      addLettering(group, 'HALICIOĞLU DATA SCIENCE INSTITUTE', '#f7f4e9', 4.1,
        x + n * 0.30, base + 2.76, z, face);
      for (const zOffset of [-1.32, 0, 1.32]) {
        const lamp = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 5, 16), frame);
        lamp.rotation.x = Math.PI / 2;
        lamp.position.set(x + n * 0.48, base + 5.36, z + zOffset);
        group.add(lamp);
      }
    } else {
      box(concrete, x + n * 0.40, base + 2.96, z, width + 0.6, 0.4, 0.95, face);
      addLettering(group, 'Center for Memory & Recording Research', '#383633', 5.7,
        x + n * 0.15, base + 3.47, z + 3.2, face);
      // Recessed gravel and planted trays on the low wing visible from Warren Mall.
      const soil = new THREE.MeshStandardMaterial({ color: 0x635546, roughness: 0.96 });
      const groundcover = new THREE.MeshStandardMaterial({ color: 0x54634f, roughness: 0.97 });
      for (const [tx, tz, w, d] of [[171.9, 74, 3.1, 9.4], [184.3, 60.2, 9.1, 2.8], [196.1, 60.2, 9.5, 2.8]]) {
        const lx = tx - group.position.x;
        const lz = tz - group.position.z;
        const roofY = spec.height;
        box(concrete, lx, roofY + 0.15, lz, w, 0.30, d);
        box(soil, lx, roofY + 0.31, lz, w - 0.39, 0.03, d - 0.39);
        box(groundcover, lx, roofY + 0.35, lz - 0.14, w - 0.74, 0.09, d * 0.56);
      }
      // East diagonal exterior stair stringers & terraced planters (Photos 1, 2, 3)
      const cx = group.position.x;
      const cz = group.position.z;
      rotatedBox(concrete, 224.2 - cx, 4.9, 73.5 - cz, 1.8, 0.55, 13.5, -0.34, 0);
      rotatedBox(concrete, 228.5 - cx, 4.2, 68.5 - cz, 1.8, 0.55, 11.5, -0.34, 0);
      box(terracotta, 221.0 - cx, 5.2, 71.5 - cz, 3.2, 1.8, 4.8);
      // Light-grey mechanical screen enclosure on main dark-brown roof (Photos 1, 2, 3)
      box(concrete, 200.5 - cx, 13.7, 73.5 - cz, 9.4, 1.9, 6.2);
    }
  }

  for (const [material, matrices] of boxes) {
    const batch = new THREE.InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((matrix, index) => batch.setMatrixAt(index, matrix));
    group.add(batch);
  }
}
