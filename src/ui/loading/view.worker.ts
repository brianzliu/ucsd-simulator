/**
 * Draws the campus model of the loading screen. It has its own thread, because building the game world
 * keeps the page busy for seconds at a time. Plain WebGL, so it can start before Three.js has arrived.
 */
import { fetchPacked } from '../../engine/packed';
import { buildModel, type LoadingModel } from './model';
import { arrival, lens, pose, SHOT_SECONDS, SHOTS, STILL_SECONDS, WIPE, type Vec3 } from './shots';

/** How much of each part stands, 0 to 1. */
export type Layer = 'survey' | 'ground' | 'paths' | 'buildings' | 'trees';
export type ViewMessage =
  | { canvas: OffscreenCanvas; width: number; height: number; still: boolean; model: string; /** The page answers `frame` with `seen`. */ paced: boolean }
  | { seen: true }
  | { width: number; height: number }
  | { layers: Partial<Record<Layer, number>>; seconds: number; /** Clock time at which the last move began. */ arrivedAt?: number };

const COMMON = /* glsl */ `#version 300 es
precision highp float;
uniform mat4 uView;
uniform vec3 uEye;
uniform float uSurvey, uGround, uPaths, uBuildings, uTrees;
const vec3 INK = vec3(0.043, 0.122, 0.294);
const vec3 SKY = vec3(0.62, 0.79, 0.93);
const vec3 SUN = normalize(vec3(-0.55, 0.72, 0.42));
// Layers run a little past 1 so their soft front clears the far edge.
float passed(float layer, float at, float soft) { return smoothstep(0.0, soft, layer * (1.0 + soft) - at); }
vec3 light(vec3 colour, vec3 normal) {
  float sun = max(dot(normal, SUN), 0.0);
  return colour * mix(vec3(0.58, 0.70, 0.92), vec3(1.10, 1.06, 0.98), sun);
}
vec3 air(vec3 colour, vec3 at, float open) {
  float far = smoothstep(1300.0, 3300.0, distance(at, uEye));
  float rim = smoothstep(1350.0, 1780.0, max(abs(at.x + 300.0), abs(at.z - 300.0)));
  return mix(colour, mix(INK, SKY, open), max(far, rim));
}
`;
const GROUND_VERTEX = COMMON + /* glsl */ `
layout(location = 0) in vec3 aAt;
layout(location = 1) in vec2 aSlope;
out vec3 vAt; out vec2 vSlope;
void main() { vAt = aAt; vSlope = aSlope; gl_Position = uView * vec4(aAt, 1.0); }`;
const GROUND_FRAGMENT = COMMON + /* glsl */ `
in vec3 vAt; in vec2 vSlope;
uniform sampler2D uColours;
uniform vec3 uWindow;
out vec4 colour;
float line(float metres, float width) {
  float v = vAt.y / metres, f = max(fwidth(v), 1e-5);
  return (1.0 - smoothstep(width, width + 1.0, abs(fract(v - 0.5) - 0.5) / f)) * (1.0 - smoothstep(0.2, 0.6, f));
}
void main() {
  float at = pow(min(1.0, length(vAt.xz) / 3200.0), 0.6);
  vec3 normal = normalize(vec3(vSlope.x, 1.0, vSlope.y));
  bool sea = vAt.y < -112.3;
  float lines = sea ? 0.0 : max(line(4.0, 0.0) * 0.45, line(20.0, 0.35));
  float drawn = passed(uSurvey, at, 0.06);
  float front = drawn * (1.0 - passed(uSurvey, at, 0.16)) * step(0.001, uSurvey);
  vec3 plan = mix(INK, sea ? vec3(0.055, 0.17, 0.42) : vec3(0.075, 0.215, 0.52), drawn);
  plan += dot(normal.xz, vec2(-0.6, 0.45)) * 0.35 * drawn;
  plan = mix(plan, vec3(0.62, 0.78, 1.0), lines * drawn);
  plan = mix(plan, vec3(0.45, 0.68, 1.0), front * 0.35);
  float made = passed(uGround, at, 0.05);
  float edge = made * (1.0 - passed(uGround, at, 0.09)) * step(uGround, 0.999);
  vec3 real = light(texture(uColours, (vAt.xz - uWindow.xy) / uWindow.z).rgb, normalize(vec3(vSlope.x * 1.6, 1.0, vSlope.y * 1.6)));
  real = mix(real, real * 0.86, lines * 0.35);
  colour = vec4(air(mix(mix(plan, real, made), vec3(1.0), edge * 0.7), vAt, uGround), 1.0);
}`;
const SOLID_VERTEX = COMMON + /* glsl */ `
layout(location = 0) in vec3 aAt;
layout(location = 1) in float aFoot;
layout(location = 2) in vec3 aNormal;
layout(location = 3) in vec3 aColour;
layout(location = 4) in float aOrder;
uniform bool uStrip;
out vec3 vAt, vColour; out float vOrder;
void main() {
  float up = uStrip ? 1.0 : passed(uBuildings, aOrder, 0.12);
  // Overshoot slightly, then settle.
  float rise = up * (1.0 + 0.35 * sin(up * 3.14159) * (1.0 - up));
  vAt = vec3(aAt.x, mix(aFoot, aAt.y, rise), aAt.z);
  // Until it rises, a building is an outline on the plan.
  vec3 real = light(aColour, aNormal);
  vColour = uStrip ? real : mix(vec3(0.30, 0.50, 0.92), real, smoothstep(0.0, 0.35, up));
  vOrder = aOrder;
  gl_Position = uView * vec4(vAt, 1.0);
}`;
const SOLID_FRAGMENT = COMMON + /* glsl */ `
in vec3 vAt, vColour; in float vOrder;
uniform bool uStrip;
out vec4 colour;
void main() {
  float layer = uStrip ? uPaths : uSurvey;
  if (layer * 1.02 <= vOrder + 0.01) discard;
  vec3 c = vColour;
  if (uStrip) c = mix(vec3(1.0), c, clamp((layer * 1.1 - vOrder) / 0.08, 0.0, 1.0));
  colour = vec4(air(c, vAt, uGround), 1.0);
}`;
const TREE_VERTEX = COMMON + /* glsl */ `
layout(location = 0) in vec3 aAt;
layout(location = 1) in vec3 aRoot;
layout(location = 2) in vec4 aTree; // height, crown, order, shade
out vec3 vAt, vColour;
void main() {
  float up = passed(uTrees, mix(aTree.z, aTree.w, 0.45), 0.10);
  vAt = aRoot + aAt * vec3(aTree.y, aTree.x, aTree.y) * up;
  vec3 green = mix(vec3(0.24, 0.47, 0.30), vec3(0.45, 0.62, 0.33), aTree.w);
  if (length(aAt.xz) < 0.12 && aAt.y < 0.4) green = vec3(0.52, 0.44, 0.36);
  vColour = light(green, normalize(vec3(aAt.x, 0.2 + aAt.y, aAt.z))) * mix(0.72, 1.12, aAt.y);
  gl_Position = uView * vec4(vAt, 1.0);
}`;
const TREE_FRAGMENT = COMMON + /* glsl */ `
in vec3 vAt, vColour;
out vec4 colour;
void main() { colour = vec4(air(vColour, vAt, uGround), 1.0); }`;

/** Column-major projection times view. */
function viewMatrix(eye: Vec3, target: Vec3, fov: number, aspect: number, shift: [number, number]): Float32Array {
  const unit = (v: Vec3): Vec3 => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; };
  const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const back = unit([eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]]);
  const right = unit(cross([0, 1, 0], back)), up = cross(back, right);
  const f = 1 / Math.tan(fov * Math.PI / 360);
  const near = 2, far = 9000, a = (far + near) / (near - far), b = 2 * far * near / (near - far);
  const out = new Float32Array(16);
  const rows = [right, up, back], move = rows.map((row) => -dot(row, eye));
  for (let c = 0; c < 4; c++) {
    const [x, y, z] = c < 3 ? [right[c], up[c], back[c]] : move;
    out[c * 4] = f / aspect * x - shift[0] * z;
    out[c * 4 + 1] = f * y - shift[1] * z;
    out[c * 4 + 2] = a * z + (c === 3 ? b : 0);
    out[c * 4 + 3] = -z;
  }
  return out;
}

const layers: Record<Layer, { value: number; from: number; to: number; seconds: number; spent: number }> = {
  survey: rest(), ground: rest(), paths: rest(), buildings: rest(), trees: rest(),
};
function rest() { return { value: 0, from: 0, to: 0, seconds: 1, spent: 0 }; }
const size = { width: 1, height: 1 };
let arrivedAt = 0;

async function start(canvas: OffscreenCanvas, still: boolean, url: string): Promise<void> {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' });
  if (!gl) throw new Error('WebGL 2 is unavailable.');
  const model = buildModel(JSON.parse(new TextDecoder().decode(await fetchPacked(url))) as LoadingModel);

  const program = (vertex: string, fragment: string) => {
    const made = gl.createProgram()!;
    for (const [kind, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'Shader failed.');
      gl.attachShader(made, shader);
    }
    gl.linkProgram(made);
    if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(made) ?? 'Program failed.');
    const names = ['uView', 'uEye', 'uSurvey', 'uGround', 'uPaths', 'uBuildings', 'uTrees', 'uStrip', 'uColours', 'uWindow'] as const;
    return { made, at: Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(made, name)])) as Record<(typeof names)[number], WebGLUniformLocation | null> };
  };
  const attributes = (data: Float32Array, sizes: number[], first = 0, divisor = 0) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const stride = sizes.reduce((a, b) => a + b, 0) * 4;
    sizes.reduce((offset, count, i) => {
      gl.enableVertexAttribArray(first + i);
      gl.vertexAttribPointer(first + i, count, gl.FLOAT, false, stride, offset);
      gl.vertexAttribDivisor(first + i, divisor);
      return offset + count * 4;
    }, 0);
  };
  const vertexArray = (fill: () => void) => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); fill(); gl.bindVertexArray(null); return vao; };

  const groundProgram = program(GROUND_VERTEX, GROUND_FRAGMENT), solidProgram = program(SOLID_VERTEX, SOLID_FRAGMENT), treeProgram = program(TREE_VERTEX, TREE_FRAGMENT);
  const ground = vertexArray(() => {
    attributes(model.ground, [3, 2]);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, model.groundIndex, gl.STATIC_DRAW);
  });
  const blocks = vertexArray(() => attributes(model.blocks, [3, 1, 3, 3, 1]));
  const strips = vertexArray(() => attributes(model.strips, [3, 1, 3, 3, 1]));
  // A tree: a three-sided trunk and a five-sided crown, by height and radius.
  const crown: number[] = [];
  const wall = (sides: number, [y0, r0]: number[], [y1, r1]: number[]) => {
    for (let i = 0; i < sides; i++) {
      const [a, b] = [i, i + 1].map((k) => [Math.cos(k * 2 * Math.PI / sides), Math.sin(k * 2 * Math.PI / sides)]);
      crown.push(a[0] * r0, y0, a[1] * r0, a[0] * r1, y1, a[1] * r1, b[0] * r0, y0, b[1] * r0);
      if (r1 > 0) crown.push(b[0] * r0, y0, b[1] * r0, a[0] * r1, y1, a[1] * r1, b[0] * r1, y1, b[1] * r1);
    }
  };
  wall(3, [0, 0.09], [0.3, 0.07]);
  wall(5, [0.26, 0.5], [0.5, 1]);
  wall(5, [0.5, 1], [0.8, 0.72]);
  wall(5, [0.8, 0.72], [1, 0]);
  const trees = vertexArray(() => { attributes(new Float32Array(crown), [3]); attributes(model.trees, [3, 4], 1, 1); });

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, model.colourSize, model.colourSize, 0, gl.RGBA, gl.UNSIGNED_BYTE, model.colours);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.enable(gl.DEPTH_TEST);

  const draw = ({ eye, target, fov }: ReturnType<typeof arrival>, from: number) => {
    const { width, height } = size;
    const aspect = width / height, { fov: tall, shift } = lens(fov, aspect);
    const view = viewMatrix(eye, target, tall, aspect, shift);
    // A new view comes in from the left with a straight edge.
    gl.scissor(0, 0, Math.ceil(width * from), height);
    const open = layers.ground.value, sky = [0.043, 0.122, 0.294].map((ink, i) => ink + ([0.62, 0.79, 0.93][i] - ink) * open);
    gl.clearColor(sky[0], sky[1], sky[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const use = ({ made, at }: typeof groundProgram, strip = 0) => {
      gl.useProgram(made);
      gl.uniformMatrix4fv(at.uView, false, view);
      gl.uniform3fv(at.uEye, eye);
      gl.uniform1f(at.uSurvey, layers.survey.value);
      gl.uniform1f(at.uGround, layers.ground.value);
      gl.uniform1f(at.uPaths, layers.paths.value);
      gl.uniform1f(at.uBuildings, layers.buildings.value);
      gl.uniform1f(at.uTrees, layers.trees.value);
      gl.uniform1i(at.uStrip, strip);
      gl.uniform3fv(at.uWindow, model.window);
    };
    use(groundProgram);
    gl.bindVertexArray(ground);
    gl.drawElements(gl.TRIANGLES, model.groundIndex.length, gl.UNSIGNED_INT, 0);
    use(solidProgram);
    gl.bindVertexArray(blocks);
    gl.drawArrays(gl.TRIANGLES, 0, model.blocks.length / 11);
    if (layers.paths.value > 0) {
      gl.uniform1i(solidProgram.at.uStrip, 1);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(-2, -4);
      gl.bindVertexArray(strips);
      gl.drawArrays(gl.TRIANGLES, 0, model.strips.length / 11);
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    if (layers.trees.value > 0) {
      use(treeProgram);
      gl.bindVertexArray(trees);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, crown.length / 3, model.trees.length / 7);
    }
  };

  const shown = (i: number, t: number) => pose(SHOTS[i % SHOTS.length], t, model.groundY);
  let last = 0, clock = 0;
  const frame = (now: number) => {
    // The first frame can be stamped a little earlier than the clock it started from.
    const dt = last ? Math.max(0, Math.min(0.1, (now - last) / 1000)) : 0;
    last = now;
    for (const layer of Object.values(layers)) {
      layer.spent = Math.min(layer.seconds, layer.spent + dt);
      layer.value = layer.from + (layer.to - layer.from) * layer.spent / layer.seconds;
    }
    const arrived = arrivedAt ? (Date.now() - arrivedAt) / 1000 : -1, wipe = ease(arrived / WIPE);
    clock += dt;
    requestAnimationFrame(frame);
    if (unseen >= FRAMES_AHEAD) return;
    if (canvas.width !== size.width || canvas.height !== size.height) { canvas.width = size.width; canvas.height = size.height; }
    gl.viewport(0, 0, size.width, size.height);
    gl.enable(gl.SCISSOR_TEST);
    if (wipe < 1) {
      const t = clock / SHOT_SECONDS, on = Math.floor(t), over = on ? ease((t - on) * SHOT_SECONDS / WIPE) : 1;
      if (still) draw(shown(0, 0.6), 1);
      else {
        if (over < 1) draw(shown(on - 1, 1 + t - on), 1);
        draw(shown(on, t - on), over);
      }
    }
    if (wipe > 0) draw(arrival(still ? STILL_SECONDS : arrived), still ? 1 : wipe);
    if (paced) { unseen++; self.postMessage('frame'); }
  };
  frame(performance.now());
  self.postMessage('drawn');
}
const ease = (t: number) => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c); };

/**
 * Safari hands every frame to the page's thread and keeps it until that thread is free. The page is busy for
 * seconds at a time while it builds the campus, so without a limit gigabytes of unseen frames pile up.
 */
const FRAMES_AHEAD = 2;
let paced = false, unseen = 0;

self.onmessage = ({ data }: MessageEvent<ViewMessage>) => {
  if ('seen' in data) { unseen--; return; }
  if ('width' in data) { size.width = data.width; size.height = data.height; }
  if ('canvas' in data) paced = data.paced;
  if ('canvas' in data) start(data.canvas, data.still, data.model).catch((error) => { console.warn('Loading view unavailable.', error); self.postMessage('failed'); });
  if ('layers' in data) {
    for (const [name, to] of Object.entries(data.layers) as [Layer, number][]) {
      const layer = layers[name];
      Object.assign(layer, { from: layer.value, to, seconds: Math.max(0.05, data.seconds), spent: 0 });
    }
    arrivedAt = data.arrivedAt ?? arrivedAt;
  }
};
