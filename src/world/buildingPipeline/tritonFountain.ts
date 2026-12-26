import * as THREE from 'three';

/** Sculpted low-poly Triton and the inset round fountain at the foot of the steps. */
export function createTritonFountain(): THREE.Group {
  const group = new THREE.Group();
  const bronze = new THREE.MeshStandardMaterial({ color: 0x7a6b52, roughness: 0.40, metalness: 0.76 });
  const patina = new THREE.MeshStandardMaterial({ color: 0x767f61, roughness: 0.46, metalness: 0.62 });
  const basin = new THREE.MeshStandardMaterial({ color: 0xcdc5ae, roughness: 0.80 });
  const basinInner = new THREE.MeshStandardMaterial({ color: 0x4c4d47, roughness: 0.86 });
  const water = new THREE.MeshStandardMaterial({ color: 0x2f6670, roughness: 0.15, metalness: 0.45 });
  const spray = new THREE.MeshStandardMaterial({
    color: 0xeaf7f8, roughness: 0.26, transparent: true, opacity: 0.70, depthWrite: false,
  });
  const sphere = new THREE.SphereGeometry(1, 12, 9);

  const place = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    mesh.castShadow = material === bronze || material === patina;
    group.add(mesh);
    return mesh;
  };
  const ellipsoid = (x: number, y: number, z: number, w: number, h: number, d: number, material = bronze) => {
    const mesh = place(sphere, material, x, y, z);
    mesh.scale.set(w, h, d);
    return mesh;
  };
  const limb = (a: [number, number, number], b: [number, number, number], r0: number, r1: number, material = bronze) => {
    const start = new THREE.Vector3(...a);
    const end = new THREE.Vector3(...b);
    const delta = end.clone().sub(start);
    const middle = start.addScaledVector(delta, 0.5);
    const mesh = place(new THREE.CylinderGeometry(r1, r0, delta.length(), 10), material, middle.x, middle.y, middle.z);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  };

  // Raised stone curb, recessed dark basin, then the water sheet at the foot of the statue.
  // Kept low (0.16 m) so the basin reads as an in-ground apron rather than a raised drum.
  place(new THREE.CylinderGeometry(2.10, 2.10, 0.16, 48), basin, 0, 0.08, 0);
  place(new THREE.CylinderGeometry(1.92, 1.92, 0.06, 48), basinInner, 0, 0.12, 0);
  place(new THREE.CylinderGeometry(1.84, 1.84, 0.02, 48), water, 0, 0.16, 0);
  // Pale stone lip read from plaza distance.
  const lip = new THREE.Mesh(new THREE.RingGeometry(1.86, 2.12, 48), basin);
  lip.rotation.x = -Math.PI / 2;
  lip.position.set(0, 0.19, 0);
  lip.receiveShadow = true;
  group.add(lip);
  // Nozzle heads around the plinth so the basin reads as a working fountain.
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 + Math.PI / 10;
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.14, 8), patina);
    nozzle.position.set(Math.cos(a) * 1.35, 0.18, Math.sin(a) * 1.35);
    group.add(nozzle);
  }
  // Rock plinth the bronze figure rises from.
  const rock = ellipsoid(0, 0.42, 0, 0.62, 0.34, 0.55, basin);
  rock.rotation.y = 0.4;
  // Churned foam ring where the jet lands, then the plume rising beside the fish tail.
  const foam = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.14, 8, 26), spray);  foam.rotation.x = Math.PI / 2;
  foam.position.set(0, 0.20, 0);
  group.add(foam);
  const jets: Array<[number, number, number, number]> = [
    // [x, z, height, base radius] - three slightly separated jets read better than one cone.
    [0, 0, 1.55, 0.30],
    [0.30, -0.16, 1.05, 0.17],
    [-0.26, 0.20, 0.92, 0.16],
  ];
  for (const [jx, jz, jh, jr] of jets) {
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.07, jr, jh, 12, 1, true), spray);
    jet.position.set(jx, 0.20 + jh / 2, jz);
    group.add(jet);
  }
  const plumeCore = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.22, 1.30, 10, 1, true), spray);
  // Six perimeter jets, 0.6-0.95 m tall, so the basin reads as the working fountain in triton.jpg.
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6 + Math.PI / 12;
    const jh = 0.6 + (i % 2) * 0.35;
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, jh, 10, 1, true), spray);
    jet.position.set(Math.cos(a) * 0.95, 0.16 + jh / 2, Math.sin(a) * 0.95);
    group.add(jet);
  }
  plumeCore.position.set(0, 1.00, 0);
  group.add(plumeCore);
  for (let i = 0; i < 14; i++) {
    const a = i * Math.PI * 2 / 14;
    const r = 0.34 + (i % 4) * 0.10;
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.05 + (i % 3) * 0.02, 6, 5), spray);
    drop.position.set(Math.cos(a) * r, 0.48 + (i % 5) * 0.26, Math.sin(a) * r);
    drop.scale.y = 1.9;
    group.add(drop);
  }
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI * 2 / 10;
    const x = Math.cos(a);
    const z = Math.sin(a);
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0.36 * x, 0.16, 0.36 * z),
      new THREE.Vector3(0.42 * x, 0.92 + i % 3 * 0.07, 0.42 * z),
      new THREE.Vector3(0.17 * x, 0.78, 0.17 * z),
    );
    place(new THREE.TubeGeometry(curve, 9, 0.030, 5, false), spray, 0, 0, 0);
  }

  // Bronze figure is built at roughly 2.3 m and then scaled to the 3.2 m reference
  // proportion (3.8 m to the spear tip) without enlarging the basin or water sheet.
  const statueStart = group.children.length;
  const tail = ellipsoid(-0.20, 0.78, -0.10, 0.36, 0.19, 0.15, patina);
  tail.rotation.z = -0.39;
  const tailFin = ellipsoid(-0.34, 0.90, -0.11, 0.22, 0.09, 0.13, patina);
  tailFin.rotation.z = -0.62;
  limb([-0.5, 0.85, -0.13], [-0.11, 0.80, -0.05], 0.10, 0.19);
  limb([-0.11, 0.79, -0.05], [0.12, 1.14, 0.03], 0.17, 0.24);
  const torso = ellipsoid(0.15, 1.48, 0.065, 0.30, 0.47, 0.20);
  torso.rotation.z = -0.20;
  const chest = ellipsoid(0.19, 1.79, 0.075, 0.35, 0.19, 0.20);
  chest.rotation.z = -0.14;
  ellipsoid(0.10, 1.66, 0.05, 0.26, 0.20, 0.16);
  ellipsoid(0.22, 2.08, 0.09, 0.145, 0.19, 0.145);
  const hair = ellipsoid(0.18, 2.14, 0.055, 0.165, 0.13, 0.15);
  hair.rotation.z = 0.24;
  ellipsoid(0.22, 2.015, 0.18, 0.112, 0.125, 0.088, patina);
  ellipsoid(0.22, 2.11, 0.215, 0.035, 0.050, 0.048);
  limb([-0.05, 1.79, 0.055], [-0.27, 1.53, 0.17], 0.107, 0.076);
  limb([-0.27, 1.53, 0.17], [-0.37, 1.68, 0.26], 0.076, 0.057);
  limb([0.43, 1.79, 0.07], [0.67, 1.97, 0.09], 0.10, 0.076);
  limb([0.67, 1.97, 0.09], [0.51, 2.24, 0.15], 0.076, 0.048);
  const conch = ellipsoid(0.52, 2.26, 0.14, 0.17, 0.09, 0.085, patina);
  conch.rotation.z = 0.27;

  limb([-0.48, 0.77, 0.23], [-0.35, 2.65, 0.23], 0.027, 0.023);
  for (const x of [-0.47, -0.35, -0.23]) {
    limb([x, 2.57, 0.23], [x, x === -0.35 ? 2.88 : 2.79, 0.23], 0.023, 0.005);
  }
  limb([-0.47, 2.57, 0.23], [-0.23, 2.57, 0.23], 0.021, 0.021);

  const statue = new THREE.Group();
  for (const child of group.children.slice(statueStart)) statue.add(child);
  // Pin the tail/rock contact point while scaling, so the figure grows upward off the plinth.
  statue.scale.setScalar(1.4);
  statue.position.y = -0.312;
  group.add(statue);
  return group;
}
