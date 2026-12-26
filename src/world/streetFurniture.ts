import * as THREE from 'three';
import { PartKit } from './propKit';

/** Real campus street objects, measured from the photos in map-agents/areas/outdoors/refs/SOURCES.md. Fronts face +z. */

const SIGN_SIZE = 1024;
type Rect = [x: number, y: number, w: number, h: number];
const SIGNS = {
  emergency: [0, 0, 96, 640],
  kiosk: [110, 0, 360, 640],
  wayfinding: [480, 0, 260, 340],
  bin: [480, 350, 200, 140],
  transit: [750, 0, 260, 340],
  phone: [690, 350, 120, 150],
} as const satisfies Record<string, Rect>;

function centred(ctx: CanvasRenderingContext2D, lines: string[], x: number, y: number, step: number): void {
  ctx.textAlign = 'center';
  lines.forEach((line, i) => ctx.fillText(line, x, y + i * step));
}

/** Every printed face on the street objects, in one texture. */
export function createSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIGN_SIZE;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const panel = (name: keyof typeof SIGNS, color: string): Rect => {
      const rect = [...SIGNS[name]] as Rect;
      ctx.fillStyle = color;
      ctx.fillRect(...rect);
      return rect;
    };
    let [x, y, w, h] = panel('emergency', '#1b63b4');
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 66px sans-serif';
    centred(ctx, [...'EMERGENCY'], x + w / 2, y + 66, 68);

    [x, y, w, h] = panel('kiosk', '#0d1015');
    ctx.fillStyle = '#c9ccd0';
    ctx.fillRect(x, y, w, 76);
    ctx.fillStyle = '#23303f';
    ctx.font = 'bold 40px serif';
    centred(ctx, ['UC San Diego'], x + w / 2, y + 52, 0);
    ctx.fillStyle = '#dcecf5';
    ctx.fillRect(x + 22, y + 98, w - 44, h - 124);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = ['#2d5f7f', '#7f5a3a', '#35518c', '#3d6b52'][i];
      ctx.fillRect(x + 38, y + 122 + i * 124, 92, 92);
      ctx.fillStyle = '#4a5663';
      for (let k = 0; k < 4; k++) ctx.fillRect(x + 146, y + 128 + i * 124 + k * 22, 150 - k * 22, 9);
    }

    [x, y, w, h] = panel('wayfinding', '#efeadb');
    ctx.fillStyle = '#26282a';
    ctx.textAlign = 'left';
    ctx.font = 'bold 34px serif';
    ['UC San Diego', 'Campus'].forEach((line, i) => ctx.fillText(line, x + 20, y + 52 + i * 42));
    ctx.fillRect(x + 20, y + 124, w - 40, 3);
    ctx.font = 'bold 27px serif';
    ['↑ Geisel Library', '→ Price Center', '← Ridge Walk', '↑ Transit'].forEach((line, i) => ctx.fillText(line, x + 20, y + 172 + i * 42));

    [x, y, w, h] = panel('bin', '#1d4f8f');
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px sans-serif';
    centred(ctx, ['RECYCLE', 'LANDFILL'], x + w / 2, y + 58, 48);

    [x, y, w, h] = panel('transit', '#17345c');
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px sans-serif';
    centred(ctx, ['TRITON', 'TRANSIT'], x + w / 2, y + 70, 46);
    ctx.fillStyle = '#f0b323';
    ctx.fillRect(x + 20, y + 146, w - 40, 6);
    ctx.fillStyle = '#ffffff';
    ctx.font = '26px sans-serif';
    centred(ctx, ['Shuttle Stop'], x + w / 2, y + 200, 0);

    [x, y, w, h] = panel('phone', '#c6c9cc');
    ctx.fillStyle = '#c32626';
    ctx.beginPath();
    ctx.arc(x + w / 2, y + 96, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4b4f54';
    for (let i = 0; i < 4; i++) ctx.fillRect(x + 32, y + 22 + i * 10, w - 64, 4);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Printed face of a sign. */
function face(name: keyof typeof SIGNS, w: number, h: number, x: number, y: number, z: number, yaw = 0): THREE.BufferGeometry {
  const [sx, sy, sw, sh] = SIGNS[name];
  const geometry = new THREE.PlaneGeometry(w, h).rotateY(yaw).translate(x, y, z);
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (sx + uv.getX(i) * sw) / SIGN_SIZE, 1 - (sy + (1 - uv.getY(i)) * sh) / SIGN_SIZE);
  return geometry;
}

export interface Furniture { body: THREE.BufferGeometry; faces?: THREE.BufferGeometry[]; glow?: THREE.BufferGeometry }

/** Blue call box tower: square column, steel phone panel and a strobe on a hooked arm. */
export function emergencyTower(): Furniture {
  const blue = 0x1b63b4;
  return {
    body: new PartKit()
      .box(0.5, 0.1, 0.5, 0, 0, 0, 0x9d9a92)
      .box(0.27, 2.7, 0.27, 0, 1.35, 0, blue)
      .box(0.21, 0.3, 0.02, 0, 1.13, 0.13, 0x20262e)
      .box(0.2, 0.04, 0.2, 0, 2.72, 0, 0x154f92)
      .tube([[0.14, 2.3, 0], [0.24, 2.36, 0], [0.24, 3.3, 0], [0.18, 3.42, 0], [0, 3.42, 0]], 0.028, blue, 14, 6)
      .post(0.05, 0.05, 0.08, 0, 3.34, 0, 0x154f92)
      .build(),
    faces: [
      face('emergency', 0.17, 1.13, 0, 2, 0.138),
      face('emergency', 0.17, 1.13, 0.138, 1.9, 0, Math.PI / 2),
      face('emergency', 0.17, 1.13, -0.138, 1.9, 0, -Math.PI / 2),
      face('phone', 0.19, 0.25, 0, 1.13, 0.143),
    ],
    glow: new THREE.SphereGeometry(0.075, 10, 8).translate(0, 3.5, 0),
  };
}

/** Silver information kiosk with an arched cap and a tall screen. */
export function digitalKiosk(): Furniture {
  const silver = 0xb4b8bc;
  const cap = new THREE.Shape().moveTo(-0.54, 0).lineTo(0.54, 0).quadraticCurveTo(0, 0.26, -0.54, 0);
  const arch = new THREE.ExtrudeGeometry(cap, { depth: 0.38, bevelEnabled: false, curveSegments: 10 }).translate(0, 2.14, -0.19);
  return {
    body: new PartKit()
      .box(1.12, 0.08, 0.6, 0, 0, 0, 0x96938b)
      .box(1, 2.13, 0.32, 0, 1.08, 0, silver)
      .box(0.86, 1.62, 0.02, 0, 1.12, 0.162, 0x111317)
      .add(arch, silver)
      .build(),
    faces: [face('kiosk', 0.86, 1.53, 0, 1.3, 0.175)],
  };
}

/** Two-stream compacting bin: dark cabinets with a pull handle. */
export function twinBin(): Furniture {
  const kit = new PartKit().box(1.4, 0.06, 0.7, 0, 0, 0, 0x8b8880);
  const faces: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const x = side * 0.34;
    kit.box(0.62, 1.12, 0.6, x, 0.59, 0, 0x4a4e52)
      .box(0.62, 0.12, 0.66, x, 1.18, -0.01, 0x36393d, 0.12)
      .box(0.44, 0.2, 0.04, x, 0.97, 0.3, 0x202327)
      .box(0.3, 0.025, 0.05, x, 0.9, 0.33, 0xc9ccd0);
    faces.push(face('bin', 0.4, 0.28, x, 0.62, 0.302));
  }
  return { body: kit.build(), faces };
}

/** Cream panel on an exposed-aggregate concrete slab. */
export function wayfindingSign(): Furniture {
  return {
    body: new PartKit()
      .box(0.42, 2.3, 0.26, 0.28, 0.95, 0, 0xa99f90)
      .box(0.86, 1.14, 0.04, 0, 1.32, 0.17, 0x55504a)
      .build(),
    faces: [face('wayfinding', 0.84, 1.1, 0, 1.32, 0.193)],
  };
}

/** Slatted timber seat on steel frames. */
export function bench(): Furniture {
  const kit = new PartKit();
  const steel = 0x2b2e31;
  for (const x of [-0.72, 0.72]) {
    kit.box(0.05, 0.42, 0.05, x, 0.21, 0.2, steel)
      .box(0.05, 0.84, 0.05, x, 0.42, -0.24, steel, -0.12)
      .box(0.05, 0.05, 0.5, x, 0.41, 0, steel)
      .box(0.05, 0.04, 0.42, x, 0.64, 0.02, steel);
  }
  for (let i = 0; i < 5; i++) kit.box(1.75, 0.035, 0.075, 0, 0.45, 0.21 - i * 0.095, i % 2 ? 0x8d6b4a : 0x97744f);
  for (let i = 0; i < 4; i++) kit.box(1.75, 0.075, 0.03, 0, 0.55 + i * 0.095, -0.235 - i * 0.012, i % 2 ? 0x8d6b4a : 0x97744f, -0.12);
  return { body: kit.build() };
}

/** Four wide black inverted-U loops. Bikes roll in along z. */
export const RACK_PITCH = 0.78;
export function bikeRack(): Furniture {
  const kit = new PartKit();
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * RACK_PITCH;
    kit.tube([[x, -0.05, -0.32], [x, 0.66, -0.32], [x, 0.84, -0.18], [x, 0.84, 0.18], [x, 0.66, 0.32], [x, -0.05, 0.32]], 0.03, 0x1b1d1f, 14, 6);
    for (const z of [-0.32, 0.32]) kit.box(0.14, 0.012, 0.14, x, 0.006, z, 0x2a2c2e);
  }
  return { body: kit.build() };
}

/** City bicycle, 1.7 m long along z. The frame is white, so instances tint it. */
export function bicycle(): Furniture {
  const kit = new PartKit();
  const frame = 0xffffff;
  const dark = 0x0c0c0d;
  for (const z of [-0.52, 0.52]) {
    kit.add(new THREE.TorusGeometry(0.33, 0.02, 4, 18).rotateY(Math.PI / 2).translate(0, 0.345, z), dark);
    for (let i = 0; i < 3; i++) kit.add(new THREE.BoxGeometry(0.006, 0.64, 0.006).rotateX((i / 3) * Math.PI).translate(0, 0.345, z), 0x707274);
  }
  const line = (a: [number, number, number], b: [number, number, number], r = 0.017, color = frame) => kit.tube([a, b], r, color, 1, 5, true);
  line([0, 0.3, -0.06], [0, 0.82, -0.2]);
  line([0, 0.3, -0.06], [0, 0.72, 0.34], 0.02);
  line([0, 0.74, -0.18], [0, 0.78, 0.33]);
  line([0, 0.345, -0.52], [0, 0.3, -0.06], 0.012);
  line([0, 0.345, -0.52], [0, 0.72, -0.17], 0.012);
  line([0, 0.345, 0.52], [0, 0.94, 0.3], 0.015);
  line([-0.27, 0.97, 0.26], [0.27, 0.97, 0.26], 0.013, dark);
  kit.box(0.13, 0.05, 0.25, 0, 0.87, -0.22, dark).box(0.24, 0.03, 0.06, 0, 0.3, -0.06, dark);
  return { body: kit.build() };
}

/** Orange-stemmed share scooter. */
export function scooter(): Furniture {
  const orange = 0xe8562a;
  const dark = 0x232427;
  const kit = new PartKit();
  for (const z of [-0.44, 0.42]) kit.add(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 12).rotateZ(Math.PI / 2).translate(0, 0.11, z), 0x111112);
  kit.box(0.16, 0.07, 0.72, 0, 0.17, -0.06, dark)
    .box(0.1, 0.06, 0.24, 0, 0.25, -0.42, orange)
    .tube([[0, 0.16, 0.42], [0, 1.12, 0.29]], 0.034, orange, 1, 7, true)
    .tube([[-0.23, 1.13, 0.27], [0.23, 1.13, 0.27]], 0.017, dark, 1, 5, true)
    .box(0.1, 0.1, 0.05, 0, 1.13, 0.32, dark);
  return { body: kit.build() };
}

/** Flat-roofed shuttle shelter with a bench. Riders wait on the +z side. */
export function busShelter(): Furniture {
  const steel = 0x35393d;
  const kit = new PartKit().box(3.9, 0.12, 1.7, 0, -0.03, 0, 0xb1aca1);
  for (const x of [-1.7, 1.7]) for (const z of [-0.62, 0.5]) kit.box(0.08, 2.5, 0.08, x, 1.25, z, steel);
  kit.box(3.9, 0.11, 1.75, 0, 2.55, 0.02, 0x4b5054)
    .box(3.4, 0.05, 0.05, 0, 0.35, -0.62, steel).box(3.4, 0.05, 0.05, 0, 2.2, -0.62, steel).box(0.05, 1.85, 0.05, 0, 1.28, -0.62, steel)
    .box(2.2, 0.05, 0.4, 0, 0.47, -0.32, 0x8d6b4a);
  for (const x of [-0.8, 0.8]) kit.box(0.06, 0.45, 0.32, x, 0.24, -0.32, steel);
  return { body: kit.build(), glow: new THREE.BoxGeometry(3.36, 1.8, 0.015).translate(0, 1.28, -0.62) };
}

/** Blue blade on a slim post. */
export function stopSign(): Furniture {
  return {
    body: new PartKit().box(0.07, 2.8, 0.07, 0, 1.35, 0, 0x2b2e31).box(0.5, 0.66, 0.03, 0, 2.35, 0.05, 0x17345c).build(),
    faces: [face('transit', 0.48, 0.63, 0, 2.35, 0.068), face('transit', 0.48, 0.63, 0, 2.35, 0.03, Math.PI)],
  };
}

export function bollard(): Furniture {
  return {
    body: new PartKit().post(0.065, 0.07, 1.05, 0, -0.1, 0, 0x202224, 12).post(0.03, 0.065, 0.035, 0, 0.95, 0, 0x202224, 12)
      .post(0.0665, 0.067, 0.05, 0, 0.82, 0, 0xb9bcbf, 12).build(),
  };
}

export function hydrant(): Furniture {
  const yellow = 0xe0ab1c;
  return {
    body: new PartKit()
      .post(0.17, 0.17, 0.05, 0, 0, 0, 0x8a6a16, 10).post(0.11, 0.12, 0.52, 0, 0.04, 0, yellow, 10)
      .post(0.05, 0.14, 0.13, 0, 0.56, 0, yellow, 10).post(0.025, 0.03, 0.05, 0, 0.69, 0, 0x8a6a16, 5)
      .add(new THREE.CylinderGeometry(0.055, 0.055, 0.36, 8).rotateZ(Math.PI / 2).translate(0, 0.42, 0), yellow)
      .add(new THREE.CylinderGeometry(0.075, 0.075, 0.18, 8).rotateX(Math.PI / 2).translate(0, 0.4, 0.13), yellow)
      .build(),
  };
}

/** Pop-up canopy and a cloth-covered table. The roof and table cloth are white, so instances tint them. */
export function tablingCanopy(): Furniture {
  const steel = 0x4d5155;
  const kit = new PartKit();
  for (const x of [-1.42, 1.42]) for (const z of [-1.42, 1.42]) kit.box(0.045, 2.1, 0.045, x, 1.05, z, steel).box(0.13, 0.02, 0.13, x, 0.01, z, steel);
  kit.add(new THREE.CylinderGeometry(0.02, 2.13, 0.82, 4, 1, true).rotateY(Math.PI / 4).translate(0, 2.68, 0), 0xffffff);
  for (const s of [-1.5, 1.5]) kit.box(3.02, 0.26, 0.02, 0, 2.16, s, 0xe6e6e6).box(0.02, 0.26, 3.02, s, 2.16, 0, 0xe6e6e6);
  kit.box(1.84, 0.74, 0.76, 0, 0.37, 0.7, 0xf2f2f2)
    .box(0.42, 0.04, 0.3, -0.5, 0.76, 0.75, 0xfafafa).box(0.24, 0.2, 0.2, 0.55, 0.84, 0.72, 0xc9c1a8);
  for (const x of [-0.45, 0.45]) {
    kit.box(0.42, 0.04, 0.42, x, 0.45, -0.25, 0x3a3d40).box(0.42, 0.4, 0.03, x, 0.7, -0.46, 0x3a3d40);
    for (const dx of [-0.18, 0.18]) for (const dz of [-0.18, 0.18]) kit.box(0.025, 0.45, 0.025, x + dx, 0.225, -0.25 + dz, 0x2a2c2e);
  }
  return { body: kit.build() };
}

/** Navy newsstand with a yellow pyramid roof, beside the Price Center fountain. */
export function newsKiosk(): Furniture {
  const navy = 0x24507f;
  const yellow = 0xe9b949;
  return {
    body: new PartKit()
      .box(1.02, 0.14, 1.02, 0, 0.03, 0, yellow).box(0.92, 1.75, 0.92, 0, 0.95, 0, navy)
      .box(0.42, 0.95, 0.03, 0, 1.2, 0.465, 0x14304f).box(0.34, 0.3, 0.02, 0, 0.45, 0.47, 0xe9e4d4)
      .box(1.16, 0.12, 1.16, 0, 1.88, 0, yellow)
      .add(new THREE.CylinderGeometry(0.03, 0.8, 0.32, 4).rotateY(Math.PI / 4).translate(0, 2.1, 0), 0xf1cd72)
      .build(),
  };
}

/** Round steel cafe table with a blue market umbrella and two seats. */
export function umbrellaTable(): Furniture {
  const blue = 0x1f5fa8;
  const kit = new PartKit().post(0.024, 0.024, 2.5, 0, 0, 0, 0xc4c6c8, 6).post(0.28, 0.3, 0.05, 0, 0, 0, 0x3a3d40, 12)
    .post(0.52, 0.52, 0.03, 0, 0.72, 0, 0x5a5e62, 16)
    .add(new THREE.CylinderGeometry(0.04, 1.4, 0.5, 8, 1, true).translate(0, 2.35, 0), blue);
  for (const x of [-0.85, 0.85]) kit.post(0.2, 0.2, 0.04, x, 0.43, 0, 0x5a5e62, 10).post(0.03, 0.03, 0.43, x, 0, 0, 0x3a3d40, 6);
  return { body: kit.build() };
}
