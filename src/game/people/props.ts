/** Boards, scooter and bicycle that people ride. +Z is forward and y = 0 is the ground. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getVehicleMaterialLibrary } from '../../engine/vehicleMaterials';

export interface Prop {
  group: THREE.Group;
  /** Turn these about X as the prop rolls. */
  wheels: THREE.Object3D[];
  wheelRadius: number;
  dispose(): void;
}

interface Owned { dispose(): void }

/** Collects geometries and materials so one call frees them. */
export function makeOwner(): { own: <T extends Owned>(item: T) => T; dispose(): void } {
  const items: Owned[] = [];
  return {
    own(item) { items.push(item); return item; },
    dispose() { for (const item of items) item.dispose(); },
  };
}

export function buildSkateboard(): Prop {
  const { own, dispose } = makeOwner();
  const wheels: THREE.Mesh[] = [];
  const group = new THREE.Group();
  group.name = 'skateboard_prop';

  const lib = getVehicleMaterialLibrary();
  const gripMat = own(
    new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.95 })
  );
  const mapleMat = own(
    new THREE.MeshStandardMaterial({ color: 0xb9854a, roughness: 0.68 })
  );
  const deckBottomMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x182b49,
      roughness: 0.42,
      metalness: 0.15,
      envMap: lib.vehicleTextures.envMap,
      envMapIntensity: 0.7,
    })
  );
  const stripeMat = own(
    new THREE.MeshStandardMaterial({ color: 0xffcd00, roughness: 0.45 })
  );
  const truckMat = lib.chromeMat;
  const wheelMat = own(
    new THREE.MeshStandardMaterial({ color: 0xf4be00, roughness: 0.45, metalness: 0.08 })
  );

  // Side-profile curved kicktail deck extruded along width X
  const deckProfile = new THREE.Shape();
  deckProfile.moveTo(-0.41, 0.118);
  deckProfile.lineTo(-0.27, 0.092);
  deckProfile.lineTo(0.27, 0.092);
  deckProfile.lineTo(0.41, 0.118);
  deckProfile.lineTo(0.405, 0.104);
  deckProfile.lineTo(0.268, 0.078);
  deckProfile.lineTo(-0.268, 0.078);
  deckProfile.lineTo(-0.405, 0.104);
  deckProfile.closePath();

  const deckCoreGeo = own(
    new THREE.ExtrudeGeometry(deckProfile, {
      depth: 0.215,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.004,
      bevelSegments: 2,
    })
  );
  deckCoreGeo.rotateY(Math.PI / 2);
  deckCoreGeo.translate(-0.1075, 0, 0);

  const deckCore = new THREE.Mesh(deckCoreGeo, mapleMat);
  deckCore.castShadow = true;
  group.add(deckCore);

  // Grip tape top sheet + curved kicktails
  const gripTop = new THREE.Mesh(
    own(new THREE.BoxGeometry(0.22, 0.006, 0.54)),
    gripMat
  );
  gripTop.position.set(0, 0.096, 0);
  group.add(gripTop);

  const kickGripGeo = own(new THREE.BoxGeometry(0.21, 0.006, 0.145));
  for (const zSign of [-1, 1]) {
    const kick = new THREE.Mesh(kickGripGeo, gripMat);
    kick.position.set(0, 0.109, zSign * 0.34);
    kick.rotation.x = -zSign * 0.18;
    group.add(kick);
  }

  // UCSD Navy & Gold graphic ply on deck underside
  const bottomGraphic = new THREE.Mesh(
    own(new THREE.BoxGeometry(0.215, 0.005, 0.52)),
    deckBottomMat
  );
  bottomGraphic.position.set(0, 0.076, 0);
  group.add(bottomGraphic);

  const goldStripe = new THREE.Mesh(
    own(new THREE.BoxGeometry(0.08, 0.006, 0.48)),
    stripeMat
  );
  goldStripe.position.set(0, 0.074, 0);
  group.add(goldStripe);

  // Metal trucks (baseplate + kingpin + tapered hanger + 4 beveled wheels)
  const baseplateGeo = own(new THREE.BoxGeometry(0.075, 0.012, 0.09));
  const hangerGeo = own(new THREE.CylinderGeometry(0.012, 0.012, 0.225, 8));
  hangerGeo.rotateZ(Math.PI / 2);
  const kingpinGeo = own(new THREE.CylinderGeometry(0.011, 0.014, 0.036, 8));
  const wheelGeo = own(new THREE.CylinderGeometry(0.032, 0.032, 0.032, 12));
  wheelGeo.rotateZ(Math.PI / 2);

  for (const zSign of [-1, 1]) {
    const zTruck = zSign * 0.235;
    const baseplate = new THREE.Mesh(baseplateGeo, truckMat);
    baseplate.position.set(0, 0.072, zTruck);
    group.add(baseplate);

    const kingpin = new THREE.Mesh(kingpinGeo, truckMat);
    kingpin.position.set(0, 0.056, zTruck);
    kingpin.rotation.x = zSign * 0.35;
    group.add(kingpin);

    const hanger = new THREE.Mesh(hangerGeo, truckMat);
    hanger.position.set(0, 0.038, zTruck);
    group.add(hanger);

    for (const xSign of [-1, 1]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(xSign * 0.112, 0.035, zTruck);
      w.castShadow = true;
      group.add(w);
      wheels.push(w);
    }
  }
  return { group, wheels, wheelRadius: 0.032, dispose };
}

export function buildScooter(): Prop {
  const { own, dispose } = makeOwner();
  const group = new THREE.Group();
  group.name = 'spin_scooter_prop';

  const lib = getVehicleMaterialLibrary();
  const spinOrangeMat = own(
    new THREE.MeshPhysicalMaterial({
      color: 0xf45d22,
      roughness: 0.32,
      metalness: 0.28,
      clearcoat: 0.7,
      envMap: lib.vehicleTextures.envMap,
      envMapIntensity: 1.0,
    })
  );
  const darkMetalMat = own(
    new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.5, metalness: 0.65 })
  );
  const gripMat = own(
    new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.92 })
  );
  const tailLedMat = lib.taillightEmissiveMat;

  // Contoured Spin scooter deck
  const deckShape = new THREE.Shape();
  deckShape.moveTo(-0.085, -0.32);
  deckShape.lineTo(0.085, -0.32);
  deckShape.quadraticCurveTo(0.105, -0.1, 0.1, 0.18);
  deckShape.lineTo(0.068, 0.31);
  deckShape.lineTo(-0.068, 0.31);
  deckShape.lineTo(-0.1, 0.18);
  deckShape.quadraticCurveTo(-0.105, -0.1, -0.085, -0.32);

  const deckGeo = own(
    new THREE.ExtrudeGeometry(deckShape, {
      depth: 0.044,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 2,
    })
  );
  deckGeo.rotateX(Math.PI / 2);

  const deck = new THREE.Mesh(deckGeo, darkMetalMat);
  deck.position.set(0, 0.148, -0.02);
  deck.castShadow = true;
  group.add(deck);

  // Rubberized grip deck top + Spin orange side bumper trim
  const deckTop = new THREE.Mesh(
    own(new THREE.BoxGeometry(0.17, 0.01, 0.56)),
    gripMat
  );
  deckTop.position.set(0, 0.157, -0.02);
  group.add(deckTop);

  const orangeRail = new THREE.Mesh(
    own(new THREE.BoxGeometry(0.214, 0.026, 0.52)),
    spinOrangeMat
  );
  orangeRail.position.set(0, 0.128, -0.02);
  group.add(orangeRail);

  // Folding neck & Spin Orange steering column (+Z forward)
  const neckTube = new THREE.Mesh(
    own(new THREE.CylinderGeometry(0.028, 0.032, 0.16, 10)),
    darkMetalMat
  );
  neckTube.position.set(0, 0.185, 0.31);
  neckTube.rotation.x = 0.85;
  group.add(neckTube);

  const clamp = new THREE.Mesh(
    own(new THREE.CylinderGeometry(0.036, 0.036, 0.06, 10)),
    lib.chromeMat
  );
  clamp.position.set(0, 0.25, 0.37);
  clamp.rotation.x = -0.14;
  group.add(clamp);

  const stem = new THREE.Mesh(
    own(new THREE.CylinderGeometry(0.024, 0.03, 0.9, 10)),
    spinOrangeMat
  );
  stem.position.set(0, 0.69, 0.32);
  stem.rotation.x = -0.14;
  stem.castShadow = true;
  group.add(stem);

  // Front fork blades
  for (const fx of [-0.038, 0.038]) {
    const fork = new THREE.Mesh(
      own(new THREE.BoxGeometry(0.016, 0.18, 0.028)),
      darkMetalMat
    );
    fork.position.set(fx, 0.17, 0.38);
    fork.rotation.x = -0.12;
    group.add(fork);
  }

  // Handlebars + rubber grips + brake lever + bell
  const bar = new THREE.Mesh(
    own(new THREE.CylinderGeometry(0.017, 0.017, 0.48, 10)),
    darkMetalMat
  );
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 1.13, 0.255);
  group.add(bar);

  const gripGeo = own(new THREE.CylinderGeometry(0.022, 0.022, 0.12, 10));
  gripGeo.rotateZ(Math.PI / 2);
  for (const gx of [-0.19, 0.19]) {
    const grip = new THREE.Mesh(gripGeo, gripMat);
    grip.position.set(gx, 1.13, 0.255);
    group.add(grip);
  }

  const brakeLever = new THREE.Mesh(
    own(new THREE.BoxGeometry(0.075, 0.014, 0.018)),
    lib.chromeMat
  );
  brakeLever.position.set(-0.14, 1.115, 0.285);
  brakeLever.rotation.y = 0.25;
  group.add(brakeLever);

  const bell = new THREE.Mesh(
    own(new THREE.CylinderGeometry(0.016, 0.018, 0.016, 10)),
    lib.chromeMat
  );
  bell.position.set(0.11, 1.155, 0.255);
  group.add(bell);

  // Glowing LED headlight + rear fender + red tail LED
  const headlightHousing = new THREE.Mesh(
    own(new THREE.CylinderGeometry(0.024, 0.026, 0.045, 10)),
    darkMetalMat
  );
  headlightHousing.rotation.x = Math.PI / 2;
  headlightHousing.position.set(0, 1.07, 0.28);
  group.add(headlightHousing);

  const headlightLens = new THREE.Mesh(
    own(new THREE.CylinderGeometry(0.02, 0.02, 0.01, 10)),
    lib.headlightEmissiveMat
  );
  headlightLens.rotation.x = Math.PI / 2;
  headlightLens.position.set(0, 1.07, 0.304);
  group.add(headlightLens);

  const rearFender = new THREE.Mesh(
    own(new THREE.CylinderGeometry(0.125, 0.125, 0.07, 12, 1, false, -0.4, 1.5)),
    darkMetalMat
  );
  rearFender.rotation.z = Math.PI / 2;
  rearFender.position.set(0, 0.12, -0.37);
  group.add(rearFender);

  const tailLed = new THREE.Mesh(
    own(new THREE.BoxGeometry(0.045, 0.022, 0.015)),
    tailLedMat
  );
  tailLed.position.set(0, 0.19, -0.475);
  group.add(tailLed);

  // Scooter wheels (dark tire + metallic inner hub)
  const tireGeo = own(new THREE.CylinderGeometry(0.11, 0.11, 0.056, 14));
  tireGeo.rotateZ(Math.PI / 2);
  const hubGeo = own(new THREE.CylinderGeometry(0.064, 0.064, 0.06, 12));
  hubGeo.rotateZ(Math.PI / 2);

  const frontWheel = new THREE.Mesh(tireGeo, gripMat);
  frontWheel.position.set(0, 0.11, 0.39);
  const frontHub = new THREE.Mesh(hubGeo, spinOrangeMat);
  frontWheel.add(frontHub);
  group.add(frontWheel);

  const rearWheel = new THREE.Mesh(tireGeo, gripMat);
  rearWheel.position.set(0, 0.11, -0.37);
  const rearHub = new THREE.Mesh(hubGeo, spinOrangeMat);
  rearWheel.add(rearHub);
  group.add(rearWheel);
  return { group, wheels: [frontWheel, rearWheel], wheelRadius: 0.11, dispose };
}

/** Tube between two points, for bicycle frames. */
function tube(a: [number, number, number], b: [number, number, number], radius: number): THREE.BufferGeometry {
  const from = new THREE.Vector3(...a), along = new THREE.Vector3(...b).sub(from);
  const geometry = new THREE.CylinderGeometry(radius, radius, along.length(), 7);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.clone().normalize()));
  return geometry.translate(from.x + along.x / 2, from.y + along.y / 2, from.z + along.z / 2);
}

export const BIKE = { saddle: 0.9, crank: [0.3, -0.06] as const, crankLength: 0.165, grip: [0.2, 0.98, 0.4] as const, wheel: 0.345 };

/** City bicycle sized to its rider's pose: saddle, cranks and grips sit where the hands and feet go. */
export function buildBicycle(colour: number): Prop & { crank: THREE.Object3D } {
  const { own, dispose } = makeOwner();
  const group = new THREE.Group();
  const paint = own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.25 }));
  const tinted = (geometry: THREE.BufferGeometry, hex: number): THREE.BufferGeometry => {
    const c = new THREE.Color(hex), n = geometry.getAttribute('position').count;
    const colours = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) colours.set([c.r, c.g, c.b], i * 3);
    geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    return geometry;
  };
  const mesh = (parts: THREE.BufferGeometry[]): THREE.Mesh => {
    const m = new THREE.Mesh(own(mergeGeometries(parts)), paint);
    for (const part of parts) part.dispose();
    m.castShadow = true;
    return m;
  };
  const dark = 0x15171a, steel = 0xaab2ba, r = BIKE.wheel;
  const [by, bz] = BIKE.crank, [, gy, gz] = BIKE.grip;
  group.add(mesh([
    tinted(tube([0, by, bz], [0, 0.78, -0.19], 0.018), colour), tinted(tube([0, 0.72, -0.18], [0, 0.78, 0.34], 0.017), colour),
    tinted(tube([0, by, bz], [0, 0.7, 0.36], 0.02), colour), tinted(tube([0, 0.62, 0.38], [0, 0.88, 0.33], 0.02), colour),
    ...[-0.055, 0.055].flatMap((x) => [
      tinted(tube([x, by, bz], [x, r, -0.52], 0.01), colour), tinted(tube([x * 0.4, 0.74, -0.18], [x, r, -0.52], 0.009), colour),
      tinted(tube([x, 0.64, 0.385], [x, r, 0.52], 0.012), colour),
    ]),
    tinted(tube([0, 0.78, -0.19], [0, BIKE.saddle - 0.04, -0.21], 0.013), steel),
    tinted(tube([0, 0.88, 0.33], [0, gy, gz - 0.02], 0.014), steel), tinted(tube([-0.26, gy, gz], [0.26, gy, gz], 0.012), steel),
    ...[-0.21, 0.21].map((x) => tinted(tube([x - 0.05, gy, gz], [x + 0.05, gy, gz], 0.018), dark)),
    tinted(new THREE.BoxGeometry(0.15, 0.05, 0.14).translate(0, BIKE.saddle - 0.02, -0.28), dark),
    tinted(new THREE.BoxGeometry(0.05, 0.045, 0.2).translate(0, BIKE.saddle - 0.02, -0.14), dark),
  ]));
  const spokes = Array.from({ length: 6 }, (_, i) => tinted(new THREE.CylinderGeometry(0.003, 0.003, r * 1.86, 3).rotateX((i / 6) * Math.PI), steel));
  const wheelGeometry = [tinted(new THREE.TorusGeometry(r - 0.02, 0.021, 6, 26).rotateY(Math.PI / 2), dark),
    tinted(new THREE.TorusGeometry(r - 0.045, 0.012, 5, 26).rotateY(Math.PI / 2), steel),
    tinted(new THREE.CylinderGeometry(0.025, 0.025, 0.1, 8).rotateZ(Math.PI / 2), steel), ...spokes];
  const front = mesh(wheelGeometry);
  front.position.set(0, r, 0.52);
  const back = new THREE.Mesh(front.geometry, paint);
  back.castShadow = true;
  back.position.set(0, r, -0.52);
  const crank = mesh([
    tinted(new THREE.CylinderGeometry(0.09, 0.09, 0.012, 14).rotateZ(Math.PI / 2).translate(-0.06, 0, 0), dark),
    ...[1, -1].flatMap((s) => [
      tinted(new THREE.BoxGeometry(0.018, BIKE.crankLength, 0.026).translate(s * 0.08, (-s * BIKE.crankLength) / 2, 0), steel),
      tinted(new THREE.BoxGeometry(0.09, 0.02, 0.07).translate(s * 0.125, -s * BIKE.crankLength, 0), dark),
    ]),
  ]);
  crank.position.set(0, by, bz);
  group.add(front, back, crank);
  return { group, wheels: [front, back], wheelRadius: r, crank, dispose };
}

/** An open laptop. The origin is the middle of its base, with the screen on the far side. */
export function buildLaptop(): Prop {
  const { own, dispose } = makeOwner();
  const group = new THREE.Group();
  const shell = own(new THREE.MeshStandardMaterial({ color: 0x9a9da2, roughness: 0.45, metalness: 0.4 }));
  const screen = own(new THREE.MeshStandardMaterial({ color: 0x20242c, emissive: 0x6f8aa8, emissiveIntensity: 0.35, roughness: 0.3 }));
  const base = new THREE.Mesh(own(new THREE.BoxGeometry(0.31, 0.014, 0.21)), shell);
  const lid = new THREE.Mesh(own(new THREE.BoxGeometry(0.31, 0.2, 0.008).translate(0, 0.1, 0)), shell);
  lid.position.set(0, 0.005, 0.105);
  lid.rotation.x = 0.3;
  const face = new THREE.Mesh(own(new THREE.PlaneGeometry(0.29, 0.18).rotateY(Math.PI).translate(0, 0.1, -0.006)), screen);
  lid.add(face);
  base.castShadow = lid.castShadow = true;
  group.add(base, lid);
  return { group, wheels: [], wheelRadius: 1, dispose };
}
