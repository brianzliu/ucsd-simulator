import * as THREE from 'three';
import { lightUniforms, SKY_GLSL, skyUniforms } from '../engine/skyColours';

/**
 * Cast concrete that shows the boards it was poured against: courses 11 cm high with their own tone, a fine
 * shadow line between them, and the rain streaks that run down below every ledge. All of it comes from the
 * world position, so parts that meet share one pattern and nothing repeats.
 */
export function boardConcrete(color: number, name: string, weathering = 1): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.93, name });
  // Tells staticBatches.ts that the shader reads world positions only.
  material.userData.surfaceKind = 'boards';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWeather = { value: weathering };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBoardAt;\nvarying vec3 vBoardNormal;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          mat4 boardModel = modelMatrix;
          #ifdef USE_INSTANCING
            boardModel = modelMatrix * instanceMatrix;
          #endif
          vBoardAt = (boardModel * vec4(transformed, 1.0)).xyz;
          vBoardNormal = mat3(boardModel) * objectNormal;
        }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vBoardAt, vBoardNormal;
        uniform float uWeather;
        float bcHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
        float bcNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
          return mix(mix(bcHash(i), bcHash(i + vec2(1.0, 0.0)), u.x), mix(bcHash(i + vec2(0.0, 1.0)), bcHash(i + vec2(1.0)), u.x), u.y);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 n = normalize(vBoardNormal), a = abs(n);
          bool level = a.y > 0.72;
          // Distance along the wall, whichever way it faces, and height up it.
          vec2 p = level ? vBoardAt.xz : vec2(a.x > a.z ? vBoardAt.z : vBoardAt.x, vBoardAt.y);
          float foot = max(fwidth(p.y), 1e-4), course = p.y / 0.11, row = floor(course);
          // Tops of walls and decks are floated smooth. Only the undersides and faces show the boards.
          float seen = n.y > 0.72 ? 0.0 : 1.0 - smoothstep(0.05, 0.16, foot);
          float run = p.x / 2.6 + bcHash(vec2(row, 7.0));
          float board = bcHash(vec2(row, floor(run)));
          float edge = 0.11 * (0.5 - abs(fract(course) - 0.5));
          float groove = (1.0 - smoothstep(0.004, 0.006 + foot, edge)) * min(1.0, 0.012 / foot);
          float grain = bcNoise(vec2(p.x * 1.7, p.y * 26.0));
          float cloudy = bcNoise(p * 0.55) * 0.6 + bcNoise(p * 1.7 + 9.0) * 0.4;
          float streak = bcNoise(vec2(p.x * 1.1, p.y * 0.16 + 3.0)) * (0.65 + 0.7 * bcNoise(vec2(p.x * 5.3, p.y * 0.21)));
          float tone = 0.90 + 0.20 * cloudy + seen * (0.13 * (board - 0.5) + 0.08 * (grain - 0.5) - 0.16 * groove);
          vec3 stain = mix(vec3(1.0), vec3(0.62, 0.57, 0.50), uWeather * (level ? 0.22 * cloudy : smoothstep(0.38, 0.85, streak) * 0.50));
          diffuseColor.rgb *= tone * stain;
        }`);
  };
  material.customProgramCacheKey = () => 'geisel-boards';
  return material;
}

/** What a glazed wall can see, for the reflections. */
export const GLASS_KIND = { tower: 0, court: 1 } as const;

let glass: THREE.MeshBasicMaterial | undefined;

/**
 * Coated glass. It mirrors the sky of the moment, the underside of the floor above, and the trees along the
 * horizon; behind the mirror are the lit ceilings and the book stacks. The mullions are part of the shader,
 * which keeps them steady from far away.
 *
 * `uv` counts panes along the wall and metres above the sill. `aGlass` holds the reach of the ledge above,
 * the height of its underside, the height of the ceiling indoors, and the kind of wall.
 */
export function geiselGlass(): THREE.MeshBasicMaterial {
  if (glass) return glass;
  const material = new THREE.MeshBasicMaterial({ name: 'geisel-glass' });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, skyUniforms, lightUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aGlass;
        varying vec4 vGlass;
        varying vec3 vGlassAt, vGlassNormal;
        varying vec2 vPane;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vGlass = aGlass;
        vPane = uv;
        vGlassAt = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vGlassNormal = mat3(modelMatrix) * normal;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        ${SKY_GLSL}
        uniform vec3 uLightDir, uLight, uAmbient;
        varying vec4 vGlass;
        varying vec3 vGlassAt, vGlassNormal;
        varying vec2 vPane;
        float gHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
        float gNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
          return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), u.x), mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0)), u.x), u.y);
        }
        float gLine(float at, float halfWidth, float foot) {
          return (1.0 - smoothstep(halfWidth, halfWidth + foot, at)) * min(1.0, (2.0 * halfWidth + foot) / (2.0 * foot + 1e-5));
        }`)
      .replace('#include <opaque_fragment>', `
        vec3 n = normalize(vGlassNormal), view = normalize(vGlassAt - cameraPosition);
        bool court = vGlass.w > 0.5;
        vec2 pane = court ? vec2(floor(vPane.x), floor(vPane.y / 1.35)) : vec2(floor(vPane.x), 0.0);
        // No two panes hang quite true.
        vec2 lean = (vec2(gHash(pane + vGlassAt.xz * 0.0 + n.xz * 13.0), gHash(pane.yx + 5.1 + n.zx * 7.0)) - 0.5) * (court ? 0.030 : 0.016);
        vec3 right = vec3(n.z, 0.0, -n.x);
        vec3 r = reflect(view, normalize(n + right * lean.x + vec3(0.0, lean.y, 0.0)));

        vec3 day = uAmbient + uLight * max(uLightDir.y, 0.0) * 0.8;
        float bearing = atan(r.x, r.z);
        float crowns = 0.055 + 0.05 * gNoise(vec2(bearing * 9.0, 1.0)) + 0.035 * gNoise(vec2(bearing * 31.0, 4.0));
        vec3 trees = vec3(0.045, 0.062, 0.030) * day * (0.7 + 0.6 * gNoise(vec2(bearing * 60.0, r.y * 90.0)));
        vec3 ground = mix(vec3(0.10, 0.115, 0.06), vec3(0.26, 0.24, 0.21), smoothstep(-0.05, -0.35, r.y)) * day;
        vec3 seen = r.y > 0.0 ? skyClouds(r, skyClear(r), 1.0) : ground;
        float out_ = max(dot(r, n), 1e-3);
        if (court) {
          // The other wall of the court stands about 15 m away and is dark glass too.
          float across = vGlassAt.y + 15.0 * r.y / out_;
          vec3 opposite = mix(vec3(0.012, 0.014, 0.016) * day + seen * 0.10, trees, 0.3);
          seen = mix(opposite, seen, smoothstep(6.3, 6.8, across));
          seen = r.y < 0.0 ? mix(seen, vec3(0.27, 0.25, 0.22) * day, smoothstep(0.0, 0.06, vGlassAt.y - 15.0 * -r.y / out_ < 1.2 ? 0.06 : 0.0)) : seen;
        } else {
          seen = mix(trees, seen, smoothstep(crowns - 0.012, crowns + 0.012, abs(r.y)));
          // Seen from above, the panes would mirror only dark ground. The coating keeps a sheen of sky there.
          if (r.y < 0.0) seen = mix(seen * 1.5, skyClear(normalize(vec3(r.x, 0.16, r.z))), 0.5 * smoothstep(0.0, -0.08, r.y));
          if (r.y > 0.0) {
            float reach = (vGlass.y - vGlassAt.y) / r.y * out_;
            // The beams under the ledge run along the wall, 4 ft 6 in apart.
            float beam = smoothstep(0.55, 0.75, abs(fract(reach / 1.372) - 0.5) * 2.0);
            vec3 soffit = vec3(0.135, 0.112, 0.085) * (uAmbient * 0.55 + day * 0.10) * mix(0.35, 1.0, beam);
            seen = mix(soffit, seen, smoothstep(vGlass.x - 0.08, vGlass.x + 0.08, reach));
          }
        }

        // Indoors: a ceiling with rows of strip lights, and stacks some metres back from the glass.
        float evening = max(uNight, 1.0 - smoothstep(-0.06, 0.13, uSunDir.y));
        float into = max(-dot(view, n), 1e-3);
        float up = view.y > 0.0 ? (vGlass.z - vGlassAt.y) / view.y : 1e5;
        float deep = 7.5 / into;
        vec3 inside;
        if (up < deep) {
          vec3 at = vGlassAt + view * up;
          float along = dot(at, right), back = -dot(at - vGlassAt, n);
          vec2 cell = vec2(along / 2.744, back / 2.058 + 0.5), f = abs(fract(cell) - 0.5);
          float soft = clamp(fwidth(along) * 0.35, 0.004, 0.25);
          float strip = (1.0 - smoothstep(0.23, 0.23 + soft, f.x)) * (1.0 - smoothstep(0.075, 0.075 + soft, f.y));
          float lit = step(0.14, gHash(floor(cell) + 3.0));
          inside = mix(vec3(0.20, 0.19, 0.17), vec3(0.30, 0.225, 0.13), evening) * (0.22 + 1.35 * evening) + mix(vec3(1.0, 0.95, 0.86), vec3(1.0, 0.84, 0.58), evening) * strip * lit * (0.6 + 0.9 * evening);
        } else {
          vec3 at = vGlassAt + view * deep;
          float along = dot(at, right);
          float shelf = gHash(vec2(floor(along / 0.9), floor(at.y / 0.38)));
          float aisle = smoothstep(0.30, 0.36, abs(fract(along / 4.116) - 0.5));
          inside = mix(vec3(0.20, 0.17, 0.13), mix(vec3(0.10, 0.07, 0.05), vec3(0.17, 0.13, 0.10), shelf), aisle) * (0.16 + 1.9 * evening) * mix(vec3(1.0), vec3(1.15, 0.92, 0.62), evening);
          inside *= 1.0 - 0.45 * smoothstep(0.0, 2.6, vGlass.z - at.y);
        }
        if (court) inside *= 0.42;
        // By day the coating lets next to nothing out: the glass is a mirror.
        inside *= vec3(0.86, 0.97, 0.94) * mix(0.1, 1.0, evening);

        float facing = clamp(dot(-view, n), 0.0, 1.0);
        float mirror = mix(court ? 0.20 : 0.50, 1.0, pow(1.0 - facing, 5.0));
        // At night the lit rooms outshine what the coating reflects.
        vec3 shown = inside * (1.0 - mirror * 0.75) + seen * vec3(0.86, 0.97, 1.0) * mirror;

        float footX = max(fwidth(vPane.x), 1e-5), footY = max(fwidth(vPane.y), 1e-5);
        float upright = gLine(0.5 - abs(fract(vPane.x) - 0.5), court ? 0.012 : 0.024, footX);
        float bars = court ? max(upright, gLine((0.5 - abs(fract(vPane.y / 1.35) - 0.5)) * 1.35, 0.016, footY)) : upright;
        vec3 metal = (court ? vec3(0.16, 0.165, 0.165) : vec3(0.012, 0.012, 0.013)) * (day * 0.8 + 0.02);
        outgoingLight = mix(shown, metal, bars);
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'geisel-glass';
  return glass = material;
}
