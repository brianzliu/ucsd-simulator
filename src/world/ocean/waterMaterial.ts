import * as THREE from 'three';
import { noiseTexture } from '../../engine/noiseTexture';
import { lightUniforms, SKY_GLSL, skyUniforms } from '../../engine/skyColours';
import { OCEAN_Y } from '../shoreline';
import { LIP, SURF_GLSL, shoreline, WAVES } from './surf';
import { SAND_REACH } from './waterMesh';

const RIPPLES = 128;

/** Wrapping field of small wind waves. RG: slope. B: slope squared, whose mip levels say how rough a far patch of sea is. */
function rippleTexture(): THREE.DataTexture {
  const data = new Uint16Array(RIPPLES * RIPPLES * 4), parts: number[][] = [];
  let seed = 7;
  const random = () => (seed = Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x297a2d39 | 0, (seed >>> 0) / 4294967296);
  for (let i = 0; i < 72; i++) {
    const k = 2 + 24 * random() ** 1.7, turn = (random() + random() - 1) * 1.5;
    const kx = Math.round(k * Math.cos(turn)), kz = Math.round(k * Math.sin(turn)), size = Math.hypot(kx, kz) || 1;
    parts.push([kx, kz, random() * 6.283, 1 / Math.sqrt(size)]);
  }
  const slopes = new Float32Array(RIPPLES * RIPPLES * 2);
  let total = 0;
  for (let y = 0; y < RIPPLES; y++) for (let x = 0; x < RIPPLES; x++) {
    let sx = 0, sz = 0;
    for (const [kx, kz, phase, gain] of parts) {
      const c = Math.cos((kx * x + kz * y) / RIPPLES * 6.283185 + phase) * gain, size = Math.hypot(kx, kz) || 1;
      sx += c * kx / size;
      sz += c * kz / size;
    }
    slopes[(y * RIPPLES + x) * 2] = sx;
    slopes[(y * RIPPLES + x) * 2 + 1] = sz;
    total += sx * sx + sz * sz;
  }
  const scale = 1 / Math.sqrt(total / (RIPPLES * RIPPLES)), half = THREE.DataUtils.toHalfFloat;
  for (let i = 0; i < RIPPLES * RIPPLES; i++) {
    const sx = slopes[i * 2] * scale, sz = slopes[i * 2 + 1] * scale;
    data.set([half(sx), half(sz), half(sx * sx + sz * sz), half(1)], i * 4);
  }
  const texture = new THREE.DataTexture(data, RIPPLES, RIPPLES, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

const GROUND_FROM = -SAND_REACH, GROUND_TO = 58, GROUND_S = 66, GROUND_Z0 = -1850, GROUND_Z1 = 2350, GROUND_Z = 526;

/** Height of the beach and the first metres of seabed above mean sea level, laid out along the shore. */
function groundTexture(ground: (x: number, z: number) => number, shoreX: (z: number) => number): THREE.DataTexture {
  const data = new Uint16Array(GROUND_S * GROUND_Z);
  for (let j = 0; j < GROUND_Z; j++) for (let i = 0; i < GROUND_S; i++) {
    const s = GROUND_FROM + (GROUND_TO - GROUND_FROM) * i / (GROUND_S - 1), z = GROUND_Z0 + (GROUND_Z1 - GROUND_Z0) * j / (GROUND_Z - 1);
    data[j * GROUND_S + i] = THREE.DataUtils.toHalfFloat(Math.min(Math.max(ground(shoreX(z) - s, z) - OCEAN_Y, -8), 8));
  }
  const texture = new THREE.DataTexture(data, GROUND_S, GROUND_Z, THREE.RedFormat, THREE.HalfFloatType);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

const f = (n: number) => (Number.isInteger(n) ? `${n}.0` : `${n}`);

const GROUND_GLSL = /* glsl */ `
  uniform sampler2D uGround;
  float groundAt(float s, float z) {
    vec2 uv = vec2((s - ${f(GROUND_FROM)}) / ${f(GROUND_TO - GROUND_FROM)}, (z - ${f(GROUND_Z0)}) / ${f(GROUND_Z1 - GROUND_Z0)});
    return textureLod(uGround, (clamp(uv, 0.0, 1.0) * vec2(${f(GROUND_S - 1)}, ${f(GROUND_Z - 1)}) + 0.5) / vec2(${f(GROUND_S)}, ${f(GROUND_Z)}), 0.0).r;
  }
  /** Height the swash of one wave has reached, and the highest it got to while the sand is still wet. */
  vec2 swash(vec4 w, float z) {
    float since = -(w.x + delay(z)) - 1.0;
    if (since < 0.0) return vec2(-1.0, -1.0);
    float cusp = 0.78 + 0.16 * sin(z / 5.3 + w.z) + 0.12 * sin(z / 11.7 + w.w) + 0.10 * sin(z / 2.1 + w.w * 3.0);
    float top = (0.14 + 0.24 * w.y) * cusp, u = since / (6.0 + 1.6 * w.y);
    float now = top * (1.25 * sin(3.14159 * pow(min(u, 1.35), 0.62)) - 0.25);
    return vec2(now, u > 0.33 ? top * (1.0 - smoothstep(9.0, 26.0, since)) - 0.03 * since * 0.3 : now);
  }
  float swashLevel(float z) {
    float level = -1.0;
    for (int i = 0; i < 9; i++) level = max(level, swash(uWaves[i], z).x);
    return level;
  }
`;

const VERTEX = /* glsl */ `
  attribute float aKind;
  uniform float uColumnZ;
  uniform vec2 uChange;
  varying vec3 vWorld, vNormal2;
  /** Distance from the sand, height of this wave, its age since breaking, and place across the lip. */
  varying vec4 vWave;
  /** Seconds since the last two crests passed here, and how far inside their breaking points this is. */
  varying vec4 vTrail;
  varying float vSince;
  ${SURF_GLSL}
  ${GROUND_GLSL}
  uniform sampler2D uSkyNoise;

  float gAge, gHeight, gLip, gBroken;

  vec2 bend(vec2 a, vec2 b, vec2 c, float t) { return mix(mix(a, b, t), mix(b, c, t), t); }

  /** Cross-shore position and height of a vertex. */
  vec2 place(int slot, float w, float z) {
    gLip = 0.0; gBroken = 0.0; gHeight = 0.0; gAge = -9.0;
    float late = delay(z);
    if (aKind > 3.5) {
      float s = -w * w * ${f(SAND_REACH)};
      return vec2(s, max(groundAt(s, z) + 0.025, swashLevel(z)));
    }
    vec4 wave = uWaves[slot];
    float due = wave.x + late;
    float outer = reach((wave.x + uWaves[slot + 1].x) * 0.5 + late), inner = reach((wave.x + uWaves[slot - 1].x) * 0.5 + late);
    float crest = reach(due), s, y = 0.0;
    if (aKind > 2.5) {
      s = outer + 9.0 * (pow(uChange.x, w * uChange.y) - 1.0) / (uChange.x - 1.0);
    } else {
      gAge = travel(breaksAt(wave, z)) - due;
      vec3 shape = waveShape(wave, z, crest, gAge);
      gHeight = shape.x;
      float at;
      if (aKind < 0.5) at = (outer - crest) * pow(w, 1.7);
      else if (aKind < 1.5) at = -3.0 * shape.y * pow(w, 1.15);
      else at = mix(max(-3.0 * shape.y, inner - crest), inner - crest, w);
      at = clamp(at, inner - crest, outer - crest);
      float edge = at > 0.0 ? at / max(outer - crest, 0.01) : at / min(inner - crest, -0.01);
      y = profile(shape, at) * (1.0 - smoothstep(0.75, 1.0, edge));
      gBroken = smoothstep(0.45, 1.3, gAge) * smoothstep(0.05, 0.4, shape.x);

      // The lip: thrown from the crest, it falls ahead of the face and closes over it.
      float thrown = smoothstep(${f(LIP.from)}, ${f(LIP.to)}, gAge);
      float open = smoothstep(${f(LIP.from)}, ${f(LIP.whole)}, gAge) * (1.0 - smoothstep(${f(LIP.closing)}, ${f(LIP.closed)}, gAge)) * smoothstep(0.5, 1.1, shape.x);
      if (open > 0.0 && aKind > 0.5 && aKind < 1.5) {
        float H = shape.x;
        vec2 top = vec2(0.0, H), tip = vec2(-(0.10 + 1.20 * thrown) * H, H * (1.02 + 0.10 * thrown - 1.02 * thrown * thrown));
        vec2 wall = vec2(-0.16 * H, 0.64 * H), foot = vec2(-3.0 * shape.y, profile(shape, -3.0 * shape.y)), curl;
        // The edge is torn, not ruled.
        float torn = textureLod(uSkyNoise, vec2(z * 0.031 + wave.z, uTime * 0.035), 0.0).r + 0.9 * textureLod(uSkyNoise, vec2(z * 0.10, uTime * 0.09 + wave.w), 0.0).r - 0.95;
        tip += vec2(-0.55, 0.20) * torn * H * smoothstep(0.05, 0.4, thrown);
        const float A = 0.36, B = 0.64;
        if (w < A) curl = bend(top, vec2(tip.x * 0.62, max(top.y, tip.y) + 0.10 * H), tip, w / A);
        else if (w < B) curl = bend(tip - vec2(0.0, 0.015 * H), vec2(tip.x * 0.52, max(0.86 * H, tip.y)), wall, (w - A) / (B - A));
        else curl = bend(wall, vec2(0.10 * H, foot.y), foot, pow((w - B) / (1.0 - B), 0.8));
        vec2 bent = mix(vec2(at, y), curl, open);
        at = bent.x; y = bent.y;
        gLip = open * (1.0 - smoothstep(0.03, w < A ? 0.34 : 0.05, abs(w - A)));
      }
      s = crest + at;
    }
    s = max(s, 0.0);
    y += swellHeight(vec2(shoreX(z) - s, z), s);
    if (s < 40.0) y = max(y + max(swashLevel(z), 0.0) * exp(-s / 12.0), groundAt(s, z) + 0.025);
    return vec2(s, y);
  }

  void main() {
    int slot = int(position.y + 0.5);
    float z = position.x + uColumnZ, w = position.z;
    float dz = max(0.4, abs(position.x) * 0.02), dw = 0.012;
    float side = w > 0.5 ? -1.0 : 1.0;
    vec2 a = place(slot, w + dw * side, z);
    vec2 b = place(slot, w, z + dz);
    vec2 here = place(slot, w, z);
    float x = shoreX(z) - here.x;
    vec3 across = vec3(here.x - a.x, a.y - here.y, 0.0) * side, along = vec3(shoreX(z + dz) - b.x - x, b.y - here.y, dz);
    vec3 n = length(across) > 1e-4 ? cross(along, across) : vec3(0.0, 1.0, 0.0);
    // Toward the shore the rows run with +x, so the outside of the sheet is the left of that direction.
    n = aKind > 2.5 && aKind < 3.5 ? -n : aKind < 0.5 ? -n : n;
    vNormal2 = length(n) > 1e-6 ? normalize(n) : vec3(0.0, 1.0, 0.0);
    vWorld = vec3(x, here.y + ${f(OCEAN_Y)}, z);

    if (gBroken > 0.0) {
      // White water is a tumbling heap, not a smooth hump.
      vec2 q = vec2(x, z);
      float lumps = textureLod(uSkyNoise, q * 0.042 + vec2(uTime * 0.13, 0.0), 0.0).r + 0.55 * textureLod(uSkyNoise, q * 0.11 - vec2(uTime * 0.21, uTime * 0.05), 0.0).r - 0.76;
      float heap = gBroken * clamp(here.y / max(gHeight, 0.1), 0.0, 1.0) * smoothstep(1.5, 0.0, abs(w - 0.0) * (aKind < 0.5 ? 5.0 : 1.0));
      vWorld += normalize(vNormal2 + vec3(0.6, 0.6, 0.0)) * lumps * heap * (0.35 + 0.85 * gHeight);
    }

    vWave = vec4(here.x, gHeight, gAge, gLip);
    vec4 wave = uWaves[slot], before = uWaves[slot - 1];
    float clock = travel(here.x) - delay(z);
    vSince = clock - wave.x;
    vec4 last = vSince > 0.0 ? wave : before, older = vSince > 0.0 ? before : uWaves[max(slot - 2, 0)];
    vTrail = vec4(clock - last.x, breaksAt(last, z) - here.x, clock - older.x, breaksAt(older, z) - here.x);

    vec3 drawn = vWorld;
    float far = length(drawn.xz - cameraPosition.xz);
    // The earth curves away, which is what makes the horizon.
    drawn.y -= max(far * far - 4.0e6, 0.0) / 1.47e7;
    gl_Position = projectionMatrix * viewMatrix * vec4(drawn, 1.0);
    // Water past the far plane is squeezed into the last of the depth range, still in order.
    if (gl_Position.w > 3300.0) gl_Position.z = gl_Position.w - 0.0416;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D uRipples;
  uniform vec3 uLightDir, uLight, uAmbient, uGlint, uGlintDir;
  varying vec3 vWorld, vNormal2;
  varying vec4 vWave, vTrail;
  varying float vSince;
  ${SKY_GLSL}
  ${SURF_GLSL}
  ${GROUND_GLSL}

  /** Slope of the wind ripples and their roughness below pixel size. */
  vec3 ripples(vec2 p, float calm) {
    vec3 sum = vec3(0.0);
    vec4 a = texture2D(uRipples, mat2(0.94, 0.34, -0.34, 0.94) * p / 3.7 + vec2(uTime * 0.23, uTime * 0.05));
    vec4 b = texture2D(uRipples, mat2(0.80, -0.60, 0.60, 0.80) * p / 13.1 + vec2(uTime * 0.105, -uTime * 0.03));
    vec4 c = texture2D(uRipples, mat2(0.99, 0.12, -0.12, 0.99) * p / 47.0 + vec2(uTime * 0.052, uTime * 0.011));
    vec4 d = texture2D(uRipples, mat2(0.62, 0.78, -0.78, 0.62) * p / 211.0 + vec2(uTime * 0.021, 0.0));
    // The patches a breeze leaves: some water is ruffled, some lies smooth.
    float breeze = 0.55 + 0.9 * texture2D(uSkyNoise, p / 610.0 + uTime * 0.0011).r;
    vec4 gain = vec4(0.062, 0.066, 0.056, 0.040) * breeze * calm;
    sum.xy = a.xy * mat2(0.94, 0.34, -0.34, 0.94) * gain.x + b.xy * mat2(0.80, -0.60, 0.60, 0.80) * gain.y + c.xy * gain.z + d.xy * mat2(0.62, 0.78, -0.78, 0.62) * gain.w;
    vec4 spread = vec4(a.z - dot(a.xy, a.xy), b.z - dot(b.xy, b.xy), c.z - dot(c.xy, c.xy), d.z - dot(d.xy, d.xy));
    sum.z = dot(max(spread, 0.0), gain * gain);
    return sum;
  }

  /** White cover left behind a broken crest: solid, then holes, then threads, then nothing. */
  float trailFoam(vec2 p, float since, float inside, float seed, float dist) {
    if (since < 0.0 || inside < -4.0) return 0.0;
    float drift = 1.6 * (1.0 - exp(-since * 0.4));
    vec2 q = p + vec2(-drift * 2.4, 0.0) + seed;
    float warp = texture2D(uSkyNoise, q * 0.021).r - 0.5;
    q += warp * 5.0;
    float web = texture2D(uSkyNoise, q * vec2(0.034, 0.052)).a * 0.56 + texture2D(uSkyNoise, q * 0.117).a * 0.44;
    float patchy = texture2D(uSkyNoise, q * vec2(0.0083, 0.016) + 0.5).r;
    float life = exp(-since / (4.0 + 7.0 * patchy)) * smoothstep(-4.0, 7.0, inside + 10.0 * warp);
    float cut = 1.12 - life * 1.22;
    // From afar the holes merge with the threads, so the edge between them has to soften too.
    float merge = 0.34 * smoothstep(120.0, 700.0, dist);
    float cover = smoothstep(cut - merge, cut + 0.16 + 0.32 * life + merge, web + 0.12 * (patchy - 0.5)) * smoothstep(0.02, 0.16, life);
    // Up close even thick foam is a lace of bubbles with water between.
    float lace = texture2D(uSkyNoise, q * vec2(0.36, 0.5)).a * 0.6 + texture2D(uSkyNoise, q.yx * 0.97).a * 0.4;
    return smoothstep(0.22, 0.74, cover * (0.45 + 0.55 * cover) + (lace - 0.5) * 1.5 * smoothstep(0.0, 0.25, cover) + 0.12 * cover);
  }

  void main() {
    vec3 toEye = cameraPosition - vWorld;
    float dist = length(toEye);
    vec3 view = toEye / dist;
    vec2 p = vec2(vWorld.x, vWorld.z);
    float s = vWave.x, height = vWave.y, age = vWave.z;
    float level = vWorld.y - ${f(OCEAN_Y)};

    // ---- Foam ----
    float foam = 0.0, film = 0.0, sheet = 1.0, ground = -9.0;
    float broken = smoothstep(0.25, 0.9, age) * smoothstep(0.08, 0.35, height);
    foam = max(trailFoam(p, vTrail.x, vTrail.y, 0.0, dist), 0.8 * trailFoam(p, vTrail.z, vTrail.w, 31.7, dist));
    float grain = texture2D(uSkyNoise, p * 0.09 + vec2(uTime * 0.05, 0.0)).r, fine = texture2D(uSkyNoise, p * 0.31 - vec2(uTime * 0.04)).r;
    // The rolling front itself.
    float front = broken * smoothstep(-0.95, -0.35, vSince + 0.9 * (grain - 0.5)) * (1.0 - smoothstep(0.7, 2.6, vSince));
    front = max(front, broken * smoothstep(0.12, 0.42, level / max(height, 0.1)) * step(vSince, 0.6));
    front = smoothstep(0.30, 0.62, front + 0.8 * (fine - 0.5)) * smoothstep(0.0, 0.2, front);
    foam = max(foam, front);
    // The thrown lip shreds from its edge back.
    float lip = vWave.w * smoothstep(-0.32, 0.25, age);
    foam = max(foam, smoothstep(0.42, 0.95, lip * 1.05 + (fine - 0.5) * 1.3 + (grain - 0.5) * 0.5));
    // A cap of white as the crest feathers.
    float feather = smoothstep(-1.3, 0.1, age) * smoothstep(0.86, 1.0, level / max(height, 0.1)) * step(0.5, height) * step(0.0, 1.2 - age);
    foam = max(foam, feather * smoothstep(0.45, 0.75, fine));

    // ---- The edge of the sea ----
    if (s < 40.0) {
      ground = groundAt(s, p.y);
      float now = -1.0, wet = -1.0, rising = 0.0;
      for (int i = 0; i < 9; i++) {
        vec2 run = swash(uWaves[i], p.y);
        if (run.x > now) { now = run.x; rising = -(uWaves[i].x + delay(p.y)); }
        wet = max(wet, run.y);
      }
      if (s < 0.5) {
        float rag = (grain - 0.5) * 0.05 + (fine - 0.5) * 0.02;
        float deep = now - ground + rag;
        sheet = smoothstep(0.0, 0.012, deep);
        film = smoothstep(0.0, 0.05, wet - ground + rag);
        if (sheet < 0.01 && film < 0.01) discard;
        float push = 1.0 - smoothstep(1.8, 4.4, rising);
        float rim = smoothstep(0.0, 0.006, deep) * (1.0 - smoothstep(0.012 + 0.05 * push, 0.03 + 0.12 * push, deep));
        vec2 q = p + 1.6 * (texture2D(uSkyNoise, p * 0.05).rg - 0.5);
        float web = texture2D(uSkyNoise, q * vec2(0.13, 0.10) + vec2(now * 1.5, 0.0)).a * 0.5 + texture2D(uSkyNoise, q * 0.47).a * 0.5
          + 0.9 * (texture2D(uSkyNoise, p * vec2(0.045, 0.022) + 0.3).r - 0.55);
        float left = exp(-max(rising - 2.0, 0.0) / 3.2);
        foam = max(rim * (0.35 + 0.65 * push) * smoothstep(0.25, 0.5, web + 0.3 * push), sheet * smoothstep(0.93 - 0.5 * left, 1.05 - 0.3 * left, web + 0.12));
      }
    }

    // ---- Surface ----
    vec3 normal = normalize(vNormal2);
    if (dot(normal, view) < 0.0 && normal.y < 0.5) normal = -normal;
    float calm = s < 0.5 ? 0.25 : mix(0.75, 1.0, smoothstep(40.0, 200.0, s));
    vec3 wind = ripples(p, calm);
    vec3 n = normalize(normal + vec3(-wind.x, 0.0, -wind.y));
    float rough = wind.z + 0.0035 * calm + 0.0006;
    float facing = max(dot(n, view), 0.0);
    // At a grazing angle the eye meets the near sides of waves too small to see.
    float graze = sqrt(rough) * 0.9;
    float seen = max(facing, graze * 0.55);
    float fresnel = 0.02 + 0.98 * pow(1.0 - seen, 5.0) / (1.0 + 7.0 * sqrt(rough) * (1.0 - seen));

    vec3 bounce = reflect(-view, n);
    bounce.y += graze * 0.8 * (1.0 - facing);
    vec3 away = normalize(vec3(bounce.x, max(bounce.y, 0.015), bounce.z));
    vec3 mirror = skyClear(away);
    mirror = skyClouds(away, mirror, 1.5 + 26.0 * sqrt(rough));

    // ---- Colour from below ----
    vec3 sunlit = uLight * max(uLightDir.y, 0.0), skylit = uAmbient;
    float deep = max(level - (s < 57.0 ? groundAt(s, p.y) : -bedDepth(s)), 0.0);
    if (s < 0.5) deep = sheet * max(level - ground, 0.004);
    float surf = 1.0 - smoothstep(90.0, 330.0, s + 60.0 * (texture2D(uSkyNoise, p / 420.0).r - 0.5));
    vec3 tint = mix(vec3(0.006, 0.040, 0.066), vec3(0.040, 0.135, 0.130), surf);
    tint = mix(tint, vec3(0.16, 0.21, 0.17), 0.55 * exp(-deep * 1.1) * surf);
    // Bubbles under the foam brighten the water around it.
    float churn = max(exp(-max(vTrail.x, 0.0) / 7.0) * smoothstep(-6.0, 8.0, vTrail.y) * step(0.0, vTrail.x), 0.0);
    tint += vec3(0.05, 0.105, 0.095) * churn;
    vec3 body = tint * (sunlit * 1.1 + skylit * 1.15);
    // Light coming through the top of a wave.
    float rise = clamp(level / max(height, 0.4), 0.0, 1.1), wall = 1.0 - clamp(normal.y, 0.0, 1.0);
    float thin = smoothstep(0.25, 1.0, rise) * smoothstep(0.5, 1.4, height) * smoothstep(0.02, 0.4, wall + 0.25 * vWave.w);
    thin = max(thin, smoothstep(0.1, -0.4, normal.y) * smoothstep(0.4, 1.0, height));
    float into = pow(clamp(0.5 - 0.5 * dot(view, uLightDir), 0.0, 1.0), 3.0);
    body += vec3(0.05, 0.235, 0.185) * thin * (uLight * (0.10 + 0.62 * into) + skylit * 0.42);

    vec3 h = normalize(view + uGlintDir);
    vec2 miss = h.xz / max(h.y, 0.05) + n.xz / max(n.y, 0.2) * -1.0;
    float width = rough * 0.5 + 0.0009;
    float shine = exp(-dot(miss, miss) / (2.0 * width)) / (6.2832 * width);
    shine *= (0.02 + 0.98 * pow(1.0 - max(dot(view, h), 0.0), 5.0)) / (4.0 * (seen + 0.6 * sqrt(rough) + max(uGlintDir.y, 0.0) * 0.5));
    shine *= s < 0.5 ? 0.35 : 1.0;
    vec3 sparkle = uGlint * shine / (1.0 + shine * 0.10);

    float keep = exp(-deep * mix(0.75, 1.5, surf) / max(0.25, facing + 0.2));
    // The underside of a thrown lip shows only light that came through it.
    fresnel *= smoothstep(-0.35, 0.15, normal.y);
    vec3 colour = mirror * fresnel + sparkle + body * (1.0 - keep) * (1.0 - fresnel);
    float cover = 1.0 - keep * (1.0 - fresnel);

    if (s < 0.5) {
      // Behind the last swash the sand shines like glass, then dulls as it drains.
      float gloss = film * (0.02 + 0.98 * pow(1.0 - max(view.y, 0.0), 5.0)) * 0.85;
      vec3 wetLook = mirror * gloss;
      float dark = film * 0.32 * (1.0 - gloss) + gloss;
      colour = mix(wetLook + sparkle * film * 0.5, colour, sheet);
      cover = mix(dark, max(cover, dark), sheet);
    }

    // ---- Foam on top ----
    if (foam > 0.004) {
      vec2 e = vec2(0.45, 0.0);
      float bump = texture2D(uSkyNoise, p * 0.13 + vec2(uTime * 0.05, 0.0)).r;
      vec2 tilt = vec2(texture2D(uSkyNoise, (p + e.xy) * 0.13 + vec2(uTime * 0.05, 0.0)).r, texture2D(uSkyNoise, (p + e.yx) * 0.13 + vec2(uTime * 0.05, 0.0)).r) - bump;
      // Torn water scatters light from every side, so its underside is never black.
      vec3 fn = normalize(mix(normal, vec3(0.0, 1.0, 0.0), max(0.45 * lip, smoothstep(0.2, -0.5, normal.y))) + vec3(-tilt.x, 0.0, -tilt.y) * (0.7 + 2.3 * max(front, lip)) * (1.0 - smoothstep(150.0, 700.0, dist)));
      float sunny = max(dot(fn, uLightDir), 0.0) * 0.82 + 0.18 * max(dot(-fn, uLightDir) + 0.6, 0.0);
      float hollow = mix(1.0, 0.62 + 0.55 * smoothstep(0.32, 0.62, bump), 0.8 * max(front, lip));
      vec3 white = vec3(0.82, 0.86, 0.87) * (uLight * sunny + mix(uAmbient, vec3(dot(uAmbient, vec3(0.3, 0.6, 0.1))), 0.45) * (0.62 + 0.38 * fn.y)) * hollow;
      // Thin foam lets the water show.
      colour = mix(colour, white, foam);
      cover = mix(cover, 1.0, foam * 0.97);
    }

    // ---- Air between ----
    vec3 level0 = normalize(vec3(-view.x, 0.012, -view.z));
    float haze = 1.0 - exp(-dist / 15000.0 - max(dist - 9000.0, 0.0) / 60000.0);
    haze = min(haze, 0.80);
    colour = mix(colour, skyClear(level0) * cover, haze);

    gl_FragColor = vec4(colour, cover);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export interface WaterMaterial {
  material: THREE.ShaderMaterial;
  uniforms: Record<string, THREE.IUniform>;
  textures: THREE.Texture[];
}

export function createWaterMaterial(ground: (x: number, z: number) => number, shoreX: (z: number) => number): WaterMaterial {
  const shore = new THREE.DataTexture(shoreline, shoreline.length, 1, THREE.RedFormat, THREE.FloatType);
  shore.needsUpdate = true;
  const heights = groundTexture(ground, shoreX), ripples = rippleTexture();
  skyUniforms.uSkyNoise.value ??= noiseTexture();
  const uniforms = {
    ...skyUniforms,
    ...lightUniforms,
    uWaves: { value: Array.from({ length: WAVES }, () => new THREE.Vector4()) },
    uTime: { value: 0 },
    uShore: { value: shore },
    uGround: { value: heights },
    uRipples: { value: ripples },
    uColumnZ: { value: 0 },
    /** Growth of the open-sea rows and how many there are. */
    uChange: { value: new THREE.Vector2(1.135, 64) },
  };
  const material = new THREE.ShaderMaterial({
    name: 'pacific', vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, side: THREE.DoubleSide,
    transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
  });
  return { material, uniforms, textures: [shore, heights, ripples] };
}
