/** How the pictures behind the windows are stored. Shared by the shader that writes them and the one that reads them. */

/** Farthest distance a picture holds, in metres. */
export const VIEW_FAR = 60;
/** A picture from outdoors: its size in pixels, and how far it reaches to each side, down and up, in metres at one metre from the eye. */
export const FRONT = { width: 1600, height: 960, side: 1.6, down: 0.8, up: 1.12 };
/** Pixels along one face of a picture taken all round, from inside. */
export const FACE = 1024;
/**
 * Pixels along one face of the distances, each joined from `FAR_BLOCK` squared. They keep only the broad shape of the room: with every
 * chair leg in them, the places that something hid from the camera would show as speckles.
 */
export const FAR_FACE = 64, FAR_BLOCK = 8;
/** The room's own walls and window frames are left out of pictures from outdoors, to this depth, because the building shows its own. */
export const SKIN = 0.45;

/** Metres, from the red and green of a stored distance. */
export const unpackFar = (red: number, green: number): number => ((red * 256 + green) / 65535) ** 2 * VIEW_FAR;

export const VIEW_GLSL = /* glsl */ `
  vec3 packLight(vec3 c) { c = max(c, vec3(0.0)); return pow(c / (1.0 + c), vec3(1.0 / 2.2)); }
  vec3 unpackLight(vec3 c) { c = pow(min(c, vec3(0.992)), vec3(2.2)); return c / (1.0 - c); }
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
