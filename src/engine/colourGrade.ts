import * as THREE from 'three';
import { BlendFunction, Effect } from 'postprocessing';

const FRAGMENT = /* glsl */ `
  uniform vec3 uTint;

  // Shade leans blue and sunlit surfaces lean warm.
  const vec3 SHADE = vec3(0.976, 1.083, 1.15);
  const vec3 LIT = vec3(1.06, 1.04, 0.885);
  // Deepens the dark half of the picture and leaves white alone.
  const float CONTRAST = 0.25;
  const float CORNER_DARKENING = 0.31;

  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    vec3 colour = inputColor.rgb * uTint;
    float brightness = clamp(dot(colour, vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0);
    colour = clamp(colour * mix(SHADE, LIT, sqrt(brightness)), 0.0, 1.0);
    colour *= 1.0 - CONTRAST * (1.0 - colour);

    vec2 fromCentre = uv - 0.5;
    colour *= 1.0 - CORNER_DARKENING * dot(fromCentre, fromCentre);
    outputColor = vec4(clamp(colour, 0.0, 1.0), inputColor.a);
  }
`;

/** The last colour step: a tint for the time of day, blue shade against warm light, and slightly darker corners. */
export class ColourGrade extends Effect {
  private readonly tint: THREE.Color;

  constructor() {
    const tint = new THREE.Color(1, 1, 1);
    super('ColourGrade', FRAGMENT, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map([['uTint', new THREE.Uniform(tint)]]),
    });
    this.tint = tint;
  }

  public setTint([red, green, blue]: readonly [number, number, number]): void {
    this.tint.setRGB(red, green, blue, THREE.LinearSRGBColorSpace);
  }
}
