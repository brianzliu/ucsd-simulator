import * as THREE from 'three';
import { phoneTexture } from '../../engine/phoneTextures';
import { DAMP_SAND_ASL, OCEAN_Y, WRACK_ASL } from '../shoreline';

/** World rectangle of the survey masks written by scripts/build_coast_masks.py. */
export const COAST_RECT = { minX: -1650, maxX: -850, minZ: -1850, maxZ: 650 } as const;

/**
 * Torrey Pines bluffs and beach, shaded from world position. Heights are metres above the sea.
 *   rock   grey-green shale at the foot, pale Torrey Sandstone above it, rusty Linda Vista beds at the rim
 *   sand   dry and trodden above the wrack line, ribbed and dark below it
 *   mesa   packed dirt, coastal scrub and lawn from the survey masks
 * Relief is a height in metres turned into a normal with screen derivatives, so one evaluation serves both the
 * colour and the light. Every octave fades out before it gets smaller than two pixels.
 */
const COAST_GLSL = /* glsl */ `
  uniform sampler2D uCoastCover;
  uniform sampler2D uCoastRelief;
  uniform float uCoastReady;
  varying vec3 vCoastPos;
  varying vec3 vCoastNormal;
  float gCoastWeight = 0.0;
  float gCoastHeight = 0.0;
  float gCoastRough = 0.95;
  float gCoastWet = 0.0;
  float gCoastFoot = 1.0;
  float gCoastFlat = 0.0;

  float cHash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float cNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
    return mix(mix(cHash(i), cHash(i + vec2(1.0, 0.0)), u.x), mix(cHash(i + vec2(0.0, 1.0)), cHash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float cFbm(vec2 p) {
    float a = cNoise(p) * 0.55;
    p = mat2(0.8, 0.6, -0.6, 0.8) * p * 2.07 + 17.1;
    a += cNoise(p) * 0.28;
    p = mat2(0.8, 0.6, -0.6, 0.8) * p * 2.11 + 9.7;
    return a + cNoise(p) * 0.17;
  }
  vec3 cSrgb(float r, float g, float b) { return pow(vec3(r, g, b), vec3(2.2)); }
  // Share of a wave of this many cycles per metre that the pixel can still resolve.
  float cSeen(float cycles) { return 1.0 - smoothstep(0.18, 0.55, gCoastFoot * cycles); }

  // One face of the bluff: u runs along it, v is stratigraphic height. Returns relief in metres; tone gets x hollow, y bed, z seep.
  float coastFace(float u, float v, float asl, float shale, float cap, out vec3 tone) {
    float bend = cNoise(vec2(u * 0.05, asl * 0.045)) * 9.0;
    // Runnels: sharp-crested ribs that wander downhill, wide ones holding narrow ones.
    float wide = abs(cNoise(vec2(u * 0.17 + bend * 0.22, asl * 0.018)) * 2.0 - 1.0);
    float fine = abs(cNoise(vec2(u * 0.71 + bend * 0.55, asl * 0.05 + 7.0)) * 2.0 - 1.0);
    // Detail that has already faded out with distance is not worked out at all.
    float hair = gCoastFoot > 0.22 ? 0.5 : abs(cNoise(vec2(u * 2.6 + bend, asl * 0.21 + 3.0)) * 2.0 - 1.0);
    // Beds: the vertical coordinate is stretched by noise, so no two are alike, and each fades out sideways.
    float s = v + 2.4 * cNoise(vec2(v * 0.13, u * 0.004)) + 0.5 * cNoise(vec2(v * 0.6, u * 0.02));
    float thick = smoothstep(0.38, 0.62, cNoise(vec2(s * 0.24, u * 0.006 + 40.0)));
    float thin = smoothstep(0.32, 0.66, cNoise(vec2(s * 1.35 + 0.8 * cNoise(vec2(u * 0.35, asl * 0.5)), u * 0.05 + 11.0)));
    // Foreset laminae slant inside some beds and reverse in others.
    float slant = (cHash(vec2(floor(s * 0.24), 3.0)) - 0.5) * 1.1;
    float lamina = gCoastFoot > 0.09 ? 0.5 : cNoise(vec2((s + u * slant) * 6.5, u * 0.05));
    float hard = mix(0.45, 1.0, thick);
    // Weathered pockets in the sandstone.
    vec2 pocket = vec2(u + 1.3 * cNoise(vec2(u * 0.9, asl * 0.8)), s + 0.9 * cNoise(vec2(u * 0.8 + 9.0, asl * 1.1)));
    float pit = smoothstep(0.60, 0.80, cNoise(vec2(pocket.x * 0.6 + pocket.y * 0.25, pocket.y * 0.9) + 60.0) * 0.8 + cNoise(pocket * 2.3) * 0.2) * smoothstep(0.45, 0.7, cNoise(vec2(u * 0.045, s * 0.07))) * (1.0 - shale);
    float grain = gCoastFoot > 0.28 ? 0.5 : cFbm(vec2(u, asl) * 2.3);
    // Crumbling skin: knuckly lumps between finger and fist size, coarser where the bed is hard.
    float lump = gCoastFoot > 0.35 ? 0.5 : abs(cNoise(vec2(pocket.x * 1.25 + pocket.y * 0.5, pocket.y * 1.5 - pocket.x * 0.3) + 12.0) * 2.0 - 1.0) * 0.6 + abs(cNoise(mat2(0.8, 0.6, -0.6, 0.8) * vec2(u, s) * 4.1 + 5.0) * 2.0 - 1.0) * 0.4;
    float grit = gCoastFoot > 0.035 ? 0.5 : cNoise(vec2(u, asl) * 17.0) * 0.6 + cNoise(vec2(u, asl) * 41.0) * 0.4;
    float carve = mix(1.0, 0.55, shale);
    float h = -0.95 * (1.0 - wide) * carve * cSeen(0.17) - 0.34 * (1.0 - fine) * cSeen(0.71) - 0.07 * (1.0 - hair) * cSeen(2.6);
    h += (0.34 * thick + 0.15 * thin * hard) * cSeen(1.1) + 0.022 * lamina * cSeen(6.5);
    h -= 0.42 * pit * cSeen(0.9);
    h += 0.16 * grain * cSeen(3.0) + 0.26 * lump * hard * cSeen(1.9) + 0.030 * grit * cSeen(18.0);
    float hollow = ((1.0 - wide) * (1.0 - wide) * 0.50 * cSeen(0.12) + (1.0 - fine) * (1.0 - fine) * 0.28 * cSeen(0.5)) * smoothstep(0.15, 0.75, cNoise(vec2(u * 0.06 + 33.0, asl * 0.09))) + pit * 0.75 * cSeen(0.7) + (1.0 - lump) * 0.24 * cSeen(1.6);
    float seep = smoothstep(0.62, 0.86, cNoise(vec2(u * 0.13 + bend * 0.12, asl * 0.012 + 90.0))) * smoothstep(0.4, 0.7, cNoise(vec2(u * 0.03, s * 0.05 + 20.0)));
    tone = vec3(clamp(hollow, 0.0, 1.0), mix(thick, thin, 0.45 * cSeen(1.0)) + (lamina - 0.5) * 0.35 * cSeen(5.0) + (grain - 0.5) * 0.7 * cSeen(2.0) + (grit - 0.5) * 0.8 * cSeen(17.0), seep);
    return h;
  }

  vec3 coastRock(vec3 p, vec3 n, float asl, vec3 relief, out float height) {
    float drift = cFbm(p.xz * 0.011);
    float v = asl + p.z * 0.011 + (drift - 0.5) * 7.0;
    float shaleTop = 2.0 + 40.0 * cNoise(vec2(p.z * 0.0071, 5.0)) + 7.0 * cNoise(p.xz * 0.05);
    float shale = 1.0 - smoothstep(-3.0, 5.0, v - shaleTop);
    float cap = smoothstep(84.0, 95.0, v + 6.0 * cNoise(p.xz * 0.03 + 70.0));
    vec2 w = pow(abs(n.xz), vec2(3.0));
    w /= max(w.x + w.y, 1e-4);
    // A face joins at zero weight, or its relief would step at the edge.
    w = max(w - 0.06, 0.0);
    w /= w.x + w.y;
    vec3 tone = vec3(0.0), part;
    height = 0.0;
    if (w.x > 0.0) { height += w.x * coastFace(p.z, v, asl, shale, cap, part); tone += w.x * part; }
    if (w.y > 0.0) { height += w.y * coastFace(p.x + 300.0, v, asl, shale, cap, part); tone += w.y * part; }
    float bed = clamp(tone.y, 0.0, 1.0);
    vec3 sandstone = mix(cSrgb(0.745, 0.605, 0.405), cSrgb(0.875, 0.775, 0.570), bed);
    sandstone = mix(sandstone, cSrgb(0.780, 0.590, 0.345), smoothstep(0.45, 0.75, cNoise(vec2(v * 0.09, p.z * 0.004 + p.x * 0.003))) * 0.55);
    vec3 grey = mix(cSrgb(0.520, 0.520, 0.440), cSrgb(0.700, 0.690, 0.590), bed);
    grey = mix(grey, cSrgb(0.690, 0.600, 0.430), smoothstep(0.5, 0.8, cNoise(vec2(v * 0.35, p.z * 0.02))) * 0.5);
    vec3 rust = mix(cSrgb(0.590, 0.385, 0.230), cSrgb(0.760, 0.560, 0.350), bed);
    vec3 col = mix(sandstone, grey, shale * 0.75);
    col = mix(col, rust, cap * 0.7);
    // The surveyed hue shifts whole faces between grey, straw and rust.
    col = mix(col, col * vec3(1.14, 0.93, 0.70), smoothstep(0.30, 0.80, relief.r) * 0.75);
    col = mix(col, cSrgb(0.400, 0.315, 0.225), tone.z * 0.42);
    col = mix(col, cSrgb(0.430, 0.360, 0.270), smoothstep(0.35, 0.95, relief.b) * 0.45);
    return col * (1.0 - 0.52 * tone.x) * (0.90 + 0.20 * drift);
  }

  // Sharp little stones and clods: 1 on a grain, 0 between.
  float coastGrit(vec2 p) {
    vec2 i = floor(p), f = fract(p) - 0.5;
    float size = cHash(i + 3.0);
    vec2 at = vec2(cHash(i), cHash(i + 7.0)) - 0.5;
    return (1.0 - smoothstep(0.10, 0.16 + 0.30 * size * size, length(f - at * 0.5))) * step(0.72, size);
  }

  // Loose, crumbled rock at the foot of the slope and packed dirt on the mesa.
  vec3 coastDirt(vec3 p, float slopeUp, float asl, vec3 relief, out float height) {
    float broad = cFbm(p.xz * 0.045 + 31.0), mid = cFbm(p.xz * 0.6), speck = cNoise(p.xz * 5.0) * 0.6 + cNoise(p.xz * 13.0) * 0.4;
    // Rain cuts shallow branching runnels into bare sandstone.
    vec2 warp = vec2(cNoise(p.xz * 0.12), cNoise(p.xz * 0.12 + 50.0)) * 5.0;
    float runnel = abs(cNoise(p.xz * 0.16 + warp * 0.25) * 2.0 - 1.0);
    float cut = (1.0 - smoothstep(0.0, 0.16, runnel)) * smoothstep(0.30, 0.55, cNoise(p.xz * 0.05 + 9.0)) * smoothstep(0.99, 0.95, slopeUp);
    float rough = abs(cNoise(p.xz * 1.4 + 6.0) * 2.0 - 1.0);
    // Bare shelves weather into shallow basins with darker, lichen-stained floors.
    float basin = smoothstep(0.52, 0.72, cFbm(p.xz * 0.33 + 23.0)) * smoothstep(0.995, 0.96, slopeUp);
    vec3 col = mix(cSrgb(0.655, 0.560, 0.425), cSrgb(0.825, 0.750, 0.615), broad * 0.65 + mid * 0.35);
    col = mix(col, col * vec3(1.08, 0.92, 0.77), smoothstep(0.35, 0.8, relief.r) * 0.45);
    float stones = gCoastFoot > 0.1 ? 0.0 : max(coastGrit(p.xz * 6.0), coastGrit(mat2(0.8, 0.6, -0.6, 0.8) * p.xz * 15.0)) * smoothstep(0.3, 0.7, cNoise(p.xz * 0.5 + 44.0));
    // Patches of darker crust, gravel and washed sand give open ground its map-like mottling.
    float crust = smoothstep(0.48, 0.60, cFbm(p.xz * 0.16 + warp * 0.12 + 71.0)) * 0.6 + smoothstep(0.52, 0.62, cFbm(p.xz * 0.9 + 14.0)) * 0.4;
    col *= 1.0 - 0.17 * crust;
    float dust = gCoastFoot > 0.01 ? 0.5 : cNoise(p.xz * 55.0) * 0.5 + cNoise(p.xz * 130.0) * 0.5;
    col *= mix(1.0, 0.74 + 0.52 * speck, cSeen(6.0)) * mix(1.0, 0.78 + 0.44 * dust, cSeen(60.0));
    col = mix(col, col * mix(0.68, 1.22, cHash(floor(p.xz * 6.0))), stones * cSeen(6.0) * 0.8);
    col *= 1.0 - 0.34 * cut * cSeen(0.4);
    col = mix(col, col * vec3(0.80, 0.79, 0.76), basin);
    col *= 1.0 - 0.18 * (1.0 - rough) * smoothstep(0.99, 0.9, slopeUp) * cSeen(1.4);
    height = 0.09 * mid * cSeen(1.0) + 0.09 * rough * smoothstep(0.99, 0.88, slopeUp) * cSeen(1.6) + 0.035 * speck * cSeen(7.0) + 0.008 * stones * cSeen(8.0) - 0.16 * cut * cSeen(0.8) - 0.10 * basin * cSeen(0.5);
    return col;
  }

  vec3 coastScrub(vec3 p, float green, out float height) {
    float clump = cFbm(p.xz * 0.55 + 12.0), tuft = cFbm(p.xz * 2.9) * 0.6 + cFbm(mat2(0.6, 0.8, -0.8, 0.6) * p.xz * 13.0) * 0.4;
    vec3 col = mix(cSrgb(0.300, 0.300, 0.200), cSrgb(0.490, 0.450, 0.315), clump);
    col = mix(col, cSrgb(0.330, 0.380, 0.215), green * smoothstep(0.35, 0.7, cNoise(p.xz * 0.09)) * 0.75);
    height = 0.13 * clump * cSeen(0.8) + 0.05 * tuft * cSeen(5.0);
    return col * mix(1.0, 0.35 + 1.3 * tuft, cSeen(4.0));
  }

  vec3 coastLawn(vec3 p, float green, out float height) {
    float broad = cFbm(p.xz * 0.05 + 3.0), blade = cNoise(p.xz * 9.0) * 0.5 + cNoise(p.xz * 23.0) * 0.5;
    vec3 col = mix(cSrgb(0.525, 0.500, 0.330), cSrgb(0.410, 0.435, 0.245), clamp(green * 0.95 - 0.15 + (broad - 0.5) * 1.3, 0.0, 1.0));
    col = mix(col, cSrgb(0.700, 0.590, 0.420), smoothstep(0.68, 0.82, cFbm(p.xz * 0.22 + 8.0)) * 0.55);
    // Mown turf worn into tussocks and scuffs, so it still has a grain where single blades have blurred.
    float tussock = cFbm(p.xz * 1.7 + 19.0), scuff = cFbm(p.xz * 0.55 + 61.0);
    height = 0.018 * blade * cSeen(12.0) + 0.035 * tussock * cSeen(2.5) + 0.05 * broad;
    return col * mix(1.0, 0.78 + 0.44 * blade, cSeen(9.0)) * mix(1.0, 0.70 + 0.60 * tussock, cSeen(2.0)) * (0.80 + 0.40 * scuff);
  }

  // Heel and ball of footprints scattered on a jittered grid.
  float coastSteps(vec2 p) {
    vec2 i = floor(p), f = fract(p) - 0.5;
    float turn = cHash(i + 5.0) * 6.283, c = cos(turn), s = sin(turn);
    f = mat2(c, s, -s, c) * (f - 0.24 * (vec2(cHash(i), cHash(i + 9.0)) - 0.5) * 2.0);
    float sole = length(f * vec2(5.2, 2.6));
    return (1.0 - smoothstep(0.15, 0.85, sole)) * step(0.35, cHash(i + 21.0));
  }

  vec3 coastSand(vec3 p, float asl, out float height, out float wet) {
    float along = cNoise(vec2(p.z * 0.045, 1.0)) * 0.6 + cNoise(vec2(p.z * 0.17, 8.0)) * 0.25;
    float level = asl + (along - 0.42) * 0.55;
    wet = 1.0 - smoothstep(${(DAMP_SAND_ASL - 1.1).toFixed(2)}, ${DAMP_SAND_ASL.toFixed(2)}, level);
    float damp = 1.0 - smoothstep(${(DAMP_SAND_ASL - 0.2).toFixed(2)}, ${(DAMP_SAND_ASL + 0.55).toFixed(2)}, level);
    float dry = 1.0 - damp;
    float broad = cFbm(p.xz * vec2(0.09, 0.03)), mid = cFbm(p.xz * 0.8 + 4.0), grit = cNoise(p.xz * 37.0) * 0.6 + cNoise(p.xz * 90.0) * 0.4;
    vec3 col = mix(cSrgb(0.700, 0.655, 0.570), cSrgb(0.810, 0.770, 0.690), broad);
    col = mix(col, cSrgb(0.590, 0.525, 0.415), damp);
    col = mix(col, cSrgb(0.415, 0.365, 0.290), wet);
    // Black mineral sand combed into streaks parallel to the water.
    float mineral = smoothstep(0.56, 0.76, cFbm(vec2(p.x * 0.35 + cNoise(p.xz * 0.06) * 3.0, p.z * 0.035) + 15.0));
    col = mix(col, col * vec3(0.66, 0.66, 0.68), mineral * (0.20 + 0.22 * damp));
    col *= mix(1.0, 0.72 + 0.56 * grit, cSeen(45.0)) * mix(1.0, 0.86 + 0.28 * cNoise(p.xz * 9.0), dry * cSeen(9.0));
    // Kelp and driftwood litter where the last high tides stopped.
    float scatter = cNoise(p.xz * 1.3 + 7.0) * 0.22 + cNoise(p.xz * 7.1) * 0.40 + cNoise(p.xz * 19.0) * 0.38;
    float line = exp(-pow((level - ${WRACK_ASL.toFixed(2)}) / 0.075, 2.0)) + 0.55 * exp(-pow((level - 2.72) / 0.05, 2.0));
    float wrack = smoothstep(0.70, 0.76, scatter + line * 0.05) * clamp(line * 1.6, 0.0, 1.0) * smoothstep(0.30, 0.55, cNoise(vec2(p.z * 0.07, 60.0)));
    col = mix(col, cSrgb(0.235, 0.185, 0.115), wrack * mix(0.25, 0.85, cSeen(6.0)));
    float trod = dry * smoothstep(0.30, 0.60, cNoise(p.xz * 0.12 + 70.0));
    float steps = 0.0;
    if (trod > 0.0 && gCoastFoot < 0.28) {
      vec2 scuff = p.xz + 0.10 * vec2(cNoise(p.xz * 4.0), cNoise(p.xz * 4.0 + 30.0));
      steps = coastSteps(scuff * 1.7) + coastSteps(mat2(0.8, 0.6, -0.6, 0.8) * scuff * 2.1 + 31.0) + coastSteps(mat2(0.3, 0.95, -0.95, 0.3) * scuff * 2.6 + 77.0);
    }
    // Wind ripples are close-set and break up; the falling tide leaves broader, flatter ones.
    float wind = 0.0, tide = 0.0;
    if (gCoastFoot < 0.23) {
      vec2 q = p.xz + vec2(cNoise(p.xz * 0.5), cNoise(p.xz * 0.5 + 20.0)) * 0.9;
      if (gCoastFoot < 0.08) wind = sin(q.x * 44.0 + q.y * 13.0 + 5.0 * cNoise(q * 1.7)) * smoothstep(0.42, 0.7, cNoise(p.xz * 0.22 + 33.0)) * (1.0 - trod);
      tide = sin(q.x * 15.0 - q.y * 3.0 + 6.0 * cNoise(q * 0.6)) * smoothstep(0.45, 0.75, cNoise(p.xz * 0.07 + 12.0));
    }
    height = dry * (0.055 * mid * cSeen(1.6) + 0.0045 * wind * cSeen(7.0)) + trod * (0.045 * cNoise(p.xz * 2.3) * cSeen(2.3) + 0.02 * cNoise(p.xz * 6.0) * cSeen(6.0) - 0.022 * steps * cSeen(2.4));
    height += damp * (0.006 * tide * cSeen(2.4) + 0.012 * mid) + 0.05 * wrack * cSeen(3.0);
    col *= 1.0 - 0.16 * trod * clamp(steps, 0.0, 1.0) * cSeen(2.0);
    return col;
  }

  void coastSurface(inout vec3 color) {
    vec3 p = vCoastPos, n = normalize(vCoastNormal);
    if (p.x > ${COAST_RECT.maxX.toFixed(1)}) return;
    float asl = p.y - (${OCEAN_Y.toFixed(3)});
    vec3 span = fwidth(p);
    gCoastFoot = max(length(span), 1e-4);
    gCoastFlat = smoothstep(0.93, 0.985, n.y);
    vec2 uv = vec2((p.x - (${COAST_RECT.minX.toFixed(1)})) / ${(COAST_RECT.maxX - COAST_RECT.minX).toFixed(1)}, 1.0 - (p.z - (${COAST_RECT.minZ.toFixed(1)})) / ${(COAST_RECT.maxZ - COAST_RECT.minZ).toFixed(1)});
    float mapped = uCoastReady * (1.0 - smoothstep(-930.0, -855.0, p.x)) * (1.0 - smoothstep(500.0, 645.0, p.z));
    vec3 cover = mix(vec3(0.0), texture2D(uCoastCover, uv).rgb, mapped);
    vec3 relief = mix(vec3(0.35, 0.92, 0.0), texture2D(uCoastRelief, uv).rgb, mapped);
    float west = 1.0 - smoothstep(-1060.0, -1000.0, p.x);
    float steep = 1.0 - smoothstep(0.60, 0.84, n.y);
    float sand = west * (1.0 - smoothstep(3.0, 4.7, asl + (cFbm(p.xz * 0.21) - 0.5) * 2.4)) * smoothstep(0.70, 0.90, n.y);
    gCoastWeight = max(max(cover.b, steep * west), sand);
    if (gCoastWeight < 0.004) return;

    vec3 col = vec3(0.0);
    float h, height = 0.0, ragged = cFbm(p.xz * 0.45 + 2.0) - 0.5;
    float loose = smoothstep(0.62, 0.86, n.y + ragged * 0.22);
    // Single bushes a few feet across make the edge of the scrub, never a smooth outline.
    vec2 wander = p.xz + vec2(cNoise(p.xz * 1.9), cNoise(p.xz * 1.9 + 40.0)) * 0.9;
    float bush = cNoise(wander * 0.62 + 3.0) * 0.55 + cNoise(wander * 1.45 + 21.0) * 0.45;
    bush = mix(0.5, bush, cSeen(0.5)) + ((cFbm(p.xz * 3.7 + 5.0) - 0.5) * 0.55 + (cNoise(p.xz * 17.0) - 0.5) * 0.22) * cSeen(3.0);
    float plants = smoothstep(0.52, 0.72, cover.r * 0.95 + (bush - 0.5) * 1.3) * smoothstep(0.42, 0.66, n.y);
    // Bushes hold on to the ledges that a 1 m aerial cannot separate.
    plants = max(plants, smoothstep(0.68, 0.80, bush + (cNoise(p.xz * 0.12 + 80.0) - 0.5) * 0.35) * smoothstep(0.40, 0.62, cNoise(p.xz * 0.031 + 5.0)) * smoothstep(0.50, 0.66, n.y) * (1.0 - smoothstep(0.84, 0.93, n.y)) * 0.85);
    plants *= smoothstep(3.6, 5.2, asl);
    float turf = smoothstep(0.35, 0.65, cover.g + ragged * 0.4);
    plants *= 1.0 - turf;
    float rocky = (1.0 - plants) * (1.0 - turf) * (1.0 - loose), dirt = (1.0 - plants) * (1.0 - turf) * loose;
    if (sand < 0.996) {
      if (rocky > 0.0) { col += coastRock(p, n, asl, relief, h) * rocky; height += h * rocky; }
      if (dirt > 0.0) { col += coastDirt(p, n.y, asl, relief, h) * dirt; height += h * dirt; }
      if (plants > 0.0) { col += coastScrub(p, cover.r, h) * (0.62 + 0.55 * smoothstep(0.42, 0.72, bush)) * plants; height += (h + 0.16 * bush * cSeen(0.9)) * plants * plants * 0.8; }
      if (turf > 0.0) { col += coastLawn(p, cover.r, h) * turf; height += h * turf; }
      col *= mix(0.42, 1.04, relief.g);
    }
    if (sand > 0.004) {
      float wet;
      vec3 shore = coastSand(p, asl, h, wet) * mix(0.72, 1.0, relief.g);
      col = mix(col, shore, sand);
      height = mix(height, h, sand);
      gCoastWet = wet * sand;
    }
    gCoastHeight = height * gCoastWeight;
    gCoastRough = mix(0.96, 0.30, gCoastWet);
    color = mix(color, col, gCoastWeight);
  }

  vec3 coastNormal(vec3 normal) {
    if (gCoastWeight < 0.004) return normal;
    vec3 position = -vViewPosition, across = dFdx(position), up = dFdy(position);
    vec3 smoothNormal = normalize(vNormal);
    vec3 r1 = cross(up, smoothNormal), r2 = cross(smoothNormal, across);
    float det = dot(across, r1);
    vec3 gradient = sign(det) * (dFdx(gCoastHeight) * r1 + dFdy(gCoastHeight) * r2);
    // A crest seen edge-on would otherwise turn a pixel inside out.
    float push = length(gradient) / max(abs(det), 1e-7);
    gradient *= min(1.0, 1.7 / max(push, 1e-4));
    return normalize(mix(normal, normalize(abs(det) * smoothNormal - gradient), gCoastWeight));
  }
`;

const uniforms = {
  uCoastCover: { value: null as THREE.Texture | null },
  uCoastRelief: { value: null as THREE.Texture | null },
  uCoastReady: { value: 0 },
};

function loadMasks(owned: THREE.Texture[]): void {
  const blank = new THREE.DataTexture(new Uint8Array([0, 235, 0, 255]), 1, 1);
  blank.needsUpdate = true;
  uniforms.uCoastCover.value = uniforms.uCoastRelief.value = blank;
  uniforms.uCoastReady.value = 0;
  owned.push(blank);
  if (typeof document === 'undefined') return;
  const packed = [phoneTexture('coast_cover'), phoneTexture('coast_relief')];
  if (packed[0] && packed[1]) {
    [uniforms.uCoastCover.value, uniforms.uCoastRelief.value] = packed;
    uniforms.uCoastReady.value = 1;
    owned.push(packed[0], packed[1]);
    return;
  }
  const loader = new THREE.TextureLoader();
  void Promise.all(['cover', 'relief'].map((name) => loader.loadAsync(`/textures/coast_${name}.webp`))).then(([cover, relief]) => {
    for (const texture of [cover, relief]) texture.anisotropy = 4;
    uniforms.uCoastCover.value = cover;
    uniforms.uCoastRelief.value = relief;
    uniforms.uCoastReady.value = 1;
    owned.push(cover, relief);
  }).catch(() => { /* The procedural rock and sand still apply without the survey masks. */ });
}

/**
 * Paints the bluffs, beach and gliderport mesa over a ground shader. Call it last in the material's `onBeforeCompile`:
 * it only needs a world-space, untransformed terrain mesh and touches chunks that the campus ground code leaves alone.
 */
export function applyCoastMaterial(shader: THREE.WebGLProgramParametersWithUniforms, ownedTextures: THREE.Texture[]): void {
  if (!uniforms.uCoastCover.value || !ownedTextures.includes(uniforms.uCoastCover.value)) loadMasks(ownedTextures);
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vCoastPos;\nvarying vec3 vCoastNormal;')
    .replace('#include <project_vertex>', 'vCoastPos = position;\nvCoastNormal = normal;\n#include <project_vertex>');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>\n${COAST_GLSL}`)
    .replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\nif (!hazed) coastSurface(diffuseColor.rgb);')
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, gCoastRough, gCoastWeight);')
    .replace('#include <clearcoat_normal_fragment_begin>', 'normal = coastNormal(normal);\n#include <clearcoat_normal_fragment_begin>')
    // Relief must not catch sun on ground that faces away from it. This also hides the shadow map's stair-steps at grazing light.
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        reflectedLight.directDiffuse *= mix(1.0, smoothstep(0.02, 0.30, dot(normalize(vNormal), directionalLights[0].direction)), gCoastWeight * (1.0 - gCoastFlat));
      #endif`)
    // Wet sand mirrors the horizon, whose colour the fog already carries through the day.
    .replace('#include <opaque_fragment>', `#ifdef USE_FOG
        float coastGlance = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.0);
        outgoingLight = mix(outgoingLight, fogColor, gCoastWet * (0.05 + 0.55 * coastGlance));
      #endif
      #include <opaque_fragment>`);
}
