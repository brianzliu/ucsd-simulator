/** The jetpack with its flames. */
import * as THREE from 'three';
import { getVehicleMaterialLibrary } from '../../engine/vehicleMaterials';
import { makeOwner, type Prop } from './props';

export interface Jetpack extends Prop {
  setThrust(scale: number, grounded: boolean, time: number): void;
}

/** Twin turbine pack. The origin is the middle of the wearer's upper back. */
export function buildJetpack(): Jetpack {
  const { own, dispose } = makeOwner();
  const lib = getVehicleMaterialLibrary();
  const group = new THREE.Group();
  group.name = 'student_jetpack';
  const goldMat = own(new THREE.MeshStandardMaterial({ color: 0xf4be00, roughness: 0.45 }));
  const jetAlloyMat = own(
    new THREE.MeshStandardMaterial({
        color: 0xc2ccd8,
        metalness: 0.78,
        roughness: 0.24,
        envMap: lib.vehicleTextures.envMap,
        envMapIntensity: 1.25,
      })
  );
  const jetGunmetalMat = own(
    new THREE.MeshStandardMaterial({
        color: 0x1a222d,
        metalness: 0.55,
        roughness: 0.44,
        envMap: lib.vehicleTextures.envMap,
        envMapIntensity: 0.85,
      })
  );
  const jetNavyMat = own(
    new THREE.MeshStandardMaterial({
        color: 0x182b49,
        metalness: 0.35,
        roughness: 0.4,
        envMap: lib.vehicleTextures.envMap,
        envMapIntensity: 0.9,
      })
  );
  const jetCoreEmissiveMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x2de2ff,
      emissive: 0x00d8ff,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    })
  );
  const jetFlameOuterMat = own(
    new THREE.MeshBasicMaterial({
      color: 0xff7b1c,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const jetFlameCoreMat = own(
    new THREE.MeshBasicMaterial({
      color: 0xaef6ff,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );

  // Backplate frame & center Triton core manifold
  const jetPlate = new THREE.Mesh(
    own(new THREE.BoxGeometry(0.28, 0.34, 0.055)),
    jetGunmetalMat
  );
  jetPlate.position.set(0, -0.01, -0.145);
  jetPlate.castShadow = true;
  group.add(jetPlate);

  const jetManifold = new THREE.Mesh(
    own(new THREE.BoxGeometry(0.16, 0.14, 0.085)),
    jetNavyMat
  );
  jetManifold.position.set(0, 0.03, -0.19);
  group.add(jetManifold);

  const jetCoreStrip = new THREE.Mesh(
    own(new THREE.BoxGeometry(0.045, 0.1, 0.02)),
    jetCoreEmissiveMat
  );
  jetCoreStrip.position.set(0, 0.03, -0.232);
  group.add(jetCoreStrip);

  // Twin turbine canisters, intake domes, nozzles & animated exhaust flames
  const canisterGeo = own(new THREE.CylinderGeometry(0.064, 0.064, 0.34, 14));
  const domeGeo = own(new THREE.SphereGeometry(0.064, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5));
  const bandGeo = own(new THREE.CylinderGeometry(0.068, 0.068, 0.035, 14));
  const nozzleGeo = own(new THREE.CylinderGeometry(0.042, 0.068, 0.09, 12));
  const flameOuterGeo = own(new THREE.ConeGeometry(0.064, 0.44, 10));
  flameOuterGeo.rotateX(Math.PI);
  flameOuterGeo.translate(0, -0.22, 0);
  const flameCoreGeo = own(new THREE.ConeGeometry(0.034, 0.27, 8));
  flameCoreGeo.rotateX(Math.PI);
  flameCoreGeo.translate(0, -0.135, 0);

  const jetFlamePlumes: THREE.Group[] = [];

  for (const xSign of [-1, 1]) {
    const tx = xSign * 0.105;
    const tank = new THREE.Mesh(canisterGeo, jetAlloyMat);
    tank.position.set(tx, -0.015, -0.215);
    tank.castShadow = true;
    group.add(tank);

    const dome = new THREE.Mesh(domeGeo, jetNavyMat);
    dome.position.set(tx, 0.155, -0.215);
    group.add(dome);

    const goldBand = new THREE.Mesh(bandGeo, goldMat);
    goldBand.position.set(tx, 0.09, -0.215);
    group.add(goldBand);

    const lowerBand = new THREE.Mesh(bandGeo, jetGunmetalMat);
    lowerBand.position.set(tx, -0.125, -0.215);
    group.add(lowerBand);

    const nozzlePivot = new THREE.Group();
    nozzlePivot.position.set(tx, -0.185, -0.215);
    nozzlePivot.rotation.x = 0.16;
    nozzlePivot.rotation.z = xSign * 0.07;
    group.add(nozzlePivot);

    const nozzle = new THREE.Mesh(nozzleGeo, jetGunmetalMat);
    nozzle.position.set(0, -0.045, 0);
    nozzlePivot.add(nozzle);

    const plumeGroup = new THREE.Group();
    plumeGroup.position.set(0, -0.085, 0);
    const outerFlame = new THREE.Mesh(flameOuterGeo, jetFlameOuterMat);
    const innerFlame = new THREE.Mesh(flameCoreGeo, jetFlameCoreMat);
    plumeGroup.add(outerFlame, innerFlame);
    nozzlePivot.add(plumeGroup);
    jetFlamePlumes.push(plumeGroup);

    // Side thruster control arm & joystick grip reaching student hands
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(xSign * 0.12, -0.12, -0.14),
      new THREE.Vector3(xSign * 0.22, -0.15, 0.02),
      new THREE.Vector3(xSign * 0.235, -0.16, 0.2),
    ]);
    const controlArm = new THREE.Mesh(
      own(new THREE.TubeGeometry(armCurve, 10, 0.014, 6, false)),
      jetGunmetalMat
    );
    group.add(controlArm);

    const grip = new THREE.Mesh(
      own(new THREE.CylinderGeometry(0.018, 0.018, 0.095, 8)),
      jetNavyMat
    );
    grip.position.set(xSign * 0.235, -0.14, 0.215);
    grip.rotation.x = 0.35;
    group.add(grip);

    const triggerCap = new THREE.Mesh(
      own(new THREE.SphereGeometry(0.02, 8, 6)),
      goldMat
    );
    triggerCap.position.set(xSign * 0.235, -0.095, 0.232);
    group.add(triggerCap);
  }

  return {
    group, wheels: [], wheelRadius: 1, dispose,
    setThrust(scale, grounded, time) {
      const thrust = Math.max(0.12, scale * (0.86 + Math.sin(time * 24) * 0.14));
      const width = 0.65 + Math.min(0.65, scale * 0.35);
      for (const plume of jetFlamePlumes) plume.scale.set(width, thrust, width);
      jetFlameOuterMat.opacity = grounded ? 0.42 : Math.min(0.95, 0.58 + scale * 0.22);
      jetFlameCoreMat.opacity = grounded ? 0.52 : 0.95;
    },
  };
}
