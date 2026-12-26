/** How the pictures behind the windows are stored. Shared by the shader that writes them and the one that reads them. */

/** Farthest distance a picture holds, in metres. */
export const VIEW_FAR = 60;
/** Pixels along one face of the colour picture and of the distance picture. */
export const FACE = 1024, FAR_FACE = 512;

/** Metres, from the red and green of a stored distance. */
export const unpackFar = (red: number, green: number): number => ((red * 256 + green) / 65535) ** 2 * VIEW_FAR;

export const VIEW_GLSL = /* glsl */ `
  vec3 packLight(vec3 c) { c = max(c, vec3(0.0)); return pow(c / (1.0 + c), vec3(1.0 / 2.2)); }
  vec3 unpackLight(vec3 c) { c = pow(min(c, vec3(0.992)), vec3(2.2)); return c / (1.0 - c); }
  /** Red counts steps of 1/256 of the range and green what is left over, so it must be stored without loss. */
  vec3 packFar(float d) { float s = min(floor(sqrt(clamp(d / ${VIEW_FAR.toFixed(1)}, 0.0, 1.0)) * 65535.0 + 0.5), 65535.0), high = floor(s / 256.0); return vec3(high, s - high * 256.0, 0.0) / 255.0; }
`;

/**
 * Directions of the six faces as WebGL orders them, for a lookup with x turned round. That keeps every face the right way
 * round for whoever looks at the file. The file holds them in two rows of three.
 */
export const FACES: readonly { look: readonly [number, number, number]; up: readonly [number, number, number] }[] = [
  { look: [-1, 0, 0], up: [0, 1, 0] }, { look: [1, 0, 0], up: [0, 1, 0] },
  { look: [0, 1, 0], up: [0, 0, -1] }, { look: [0, -1, 0], up: [0, 0, 1] },
  { look: [0, 0, 1], up: [0, 1, 0] }, { look: [0, 0, -1], up: [0, 1, 0] },
];
export const viewFile = (site: string, view: string, far = false): string => `/interiors/${site}/${view}${far ? '-far' : ''}.webp`;
