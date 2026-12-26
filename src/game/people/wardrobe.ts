/** Picks a template and colours for a person, so few people on campus look alike. */
import * as THREE from 'three';
import { peopleAssets, type Family, type PartName, type PersonTemplate } from './assets';
import { FABRIC_MEAN, type Swim } from './beachwear';
import { Body } from './body';
import { type Uniform, wearUniform } from './uniform';

export function seededRandom(key: string): () => number {
  let state = 2166136261;
  for (const char of key) state = Math.imul(state ^ char.charCodeAt(0), 16777619);
  // Keys such as ped_7 and ped_8 differ by one letter, so stir the hash well before using it.
  state = Math.imul(state ^ (state >>> 15), 0x85ebca6b);
  state = Math.imul(state ^ (state >>> 13), 0xc2b2ae35);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Look {
  /** A fixed template, or leave it out to choose by family, sex and age. */
  template?: string;
  /** Templates to pass over, such as those of people nearby. */
  not?: readonly string[];
  family?: Family;
  masculine?: boolean;
  mature?: boolean;
  /** Garment layers to prefer, such as `shorts` for a runner. */
  wear?: readonly string[];
  /** Barefoot in beach clothes. Nobody wears them unless this is set. */
  swim?: Swim;
  skin?: number;
  hair?: number;
  top?: number;
  bottom?: number;
  shoes?: number;
  bag?: number | null;
  strap?: number;
  headphones?: number | null;
  glasses?: boolean;
  cap?: number | null;
  helmet?: number | null;
  /** Team kit painted over the clothes. */
  uniform?: Uniform;
  /** Uniform size, 1 for the template's own height. */
  scale?: number;
}

export const TOPS = [0x1d2b44, 0xe8e4da, 0x2b2c30, 0x8a9399, 0x7d2f35, 0x43604f, 0xc9a13b, 0x5a7ea3, 0xb9695a, 0x6d6485, 0xd8cdb8, 0x34505c, 0xf1f1ee, 0x9fb3a0, 0xc58d92];
const CHINOS = [0xb49a74, 0x8a7a60, 0x4b4f45, 0x2e3440, 0x6b675f, 0x1f2023];
const SHORTS = [0x2a2c30, 0x3e4a58, 0x8c8371, 0x1d2436, 0x5b6152];
const LEGGINGS = [0x17181b, 0x22242b, 0x2a2f3f, 0x3c3340, 0x2f3d3a];
const DENIM = [0xffffff, 0xc4cbd8, 0x7f8798, 0x55585f];
const SNEAKERS = [0xeeeae2, 0xdfe3e6, 0x2b2c2f, 0x8f9499, 0xc7b9a2];
const BOOTS = [0x5a3b28, 0x26211f, 0x7a5a3f];
export const BAGS = [0x23262c, 0x2d3d57, 0x5b6470, 0x7a3b36, 0x3f5a4c, 0x8a7350, 0x15171a];
const PHONES = [0x1b1c1f, 0xdedcd8, 0xb7b2ab, 0x2f3640];
const CAPS = [0x1b2c4a, 0x24262a, 0xc7a13d, 0xdcd6c8, 0x6b2f33, 0x4d5a48];
/** Layers whose own colours are already right, tinted by multiplication instead of being repainted. */
export const OWN_COLOUR = new Set(['jeans', 'jeans_f', 'denim_shorts', 'suit', 'runners', 'leather']);

const linear = new THREE.Color();
function toLinear(hex: number): [number, number, number] {
  linear.setHex(hex);
  return [linear.r, linear.g, linear.b];
}

/** Colours a part so its average comes out as `hex`. */
function paint(body: Body, part: PartName, hex: number, gain = 1): void {
  const layer = body.template.layers[part];
  const [r, g, b] = toLinear(hex).map((c) => c * gain);
  if (!layer && (part === 'top' || part === 'inner')) { body.tint(part, r / FABRIC_MEAN, g / FABRIC_MEAN, b / FABRIC_MEAN); return; }
  if (!layer || OWN_COLOUR.has(layer)) { body.tint(part, r, g, b); return; }
  const mean = peopleAssets().layerMean(layer);
  body.tint(part, r / Math.max(mean[0], 0.02), g / Math.max(mean[1], 0.02), b / Math.max(mean[2], 0.02));
}

function chooseTemplate(look: Look, random: () => number): PersonTemplate {
  const { templates, byId } = peopleAssets();
  if (look.template) {
    const exact = byId.get(look.template);
    if (exact) return exact;
  }
  const masculine = look.masculine ?? random() < 0.5;
  let pool = templates.filter((t) => t.id !== 'player' && t.masculine === masculine && (!look.family || t.family === look.family));
  const mature = pool.filter((t) => (t.old > 0.2) === Boolean(look.mature));
  if (mature.length) pool = mature;
  const dressed = pool.filter((t) => look.wear?.some((name) => t.layers.top === name || t.layers.bottom === name));
  if (dressed.length) pool = dressed;
  const fresh = pool.filter((t) => !look.not?.some((id) => id === t.id || id.startsWith(t.id + '~')));
  if (fresh.length) pool = fresh;
  return pool[Math.floor(random() * pool.length)] ?? templates[0];
}

export function bottomColour(layer: string | undefined, pick: <T>(items: readonly T[]) => T): number {
  if (layer === 'shorts') return pick(SHORTS);
  if (layer === 'leggings') return pick(LEGGINGS);
  if (layer && OWN_COLOUR.has(layer)) return pick(DENIM);
  return pick(CHINOS);
}

/** Builds a dressed body. The same seed and look always give the same person. */
export function dressBody(seed: string, look: Look = {}): Body {
  const random = seededRandom(seed + ':look');
  const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)];
  const chosen = chooseTemplate(look, random), { beachwear } = peopleAssets();
  const body = new Body(look.swim && beachwear.has(chosen) ? beachwear.dress(chosen, look.swim) : chosen);
  const { template } = body;

  const skinMean = peopleAssets().layerMean(template.layers.skin ?? '');
  if (look.skin !== undefined) {
    const skin = toLinear(look.skin);
    body.tint('skin', skin[0] / skinMean[0], skin[1] / skinMean[1], skin[2] / skinMean[2]);
  } else {
    // The darkest source skins are photographed very dark.
    const tone = (0.92 + random() * 0.24) * (template.family === 'black' ? 1.7 : 1.08);
    body.tint('skin', tone, tone * (0.98 + random() * 0.03), tone * (0.96 + random() * 0.05));
  }
  paint(body, 'hair', look.hair ?? template.hair, 1.5);
  const top = look.top ?? pick(TOPS);
  paint(body, 'top', top);
  if (look.swim) paint(body, 'inner', look.swim.sleeve ?? top);
  const suited = template.layers.top === 'suit';
  if (suited) body.tint('top', ...toLinear(look.top ?? pick([0xffffff, 0xb9c0cc])));
  paint(body, 'bottom', look.bottom ?? bottomColour(template.layers.bottom, pick));
  const shoe = template.layers.shoes ?? '';
  paint(body, 'shoes', look.shoes ?? (shoe === 'boots_f' ? pick(BOOTS) : OWN_COLOUR.has(shoe) ? 0xffffff : pick(SNEAKERS)));

  const bag = look.bag === undefined ? (random() < (look.mature ? 0.2 : 0.48) ? pick(BAGS) : null) : look.bag;
  const strap = look.strap ?? bag;
  for (const part of ['pack', 'straps'] as const) body.show(part, bag !== null);
  if (bag !== null) {
    const c = toLinear(bag), s = toLinear(strap ?? bag);
    body.tint('pack', c[0] * 1.9, c[1] * 1.9, c[2] * 1.9);
    body.tint('straps', s[0] * 1.6, s[1] * 1.6, s[2] * 1.6);
  }
  const roll = random();
  const helmet = look.helmet ?? null;
  const cap = helmet !== null ? null : look.cap === undefined ? (!look.mature && roll < 0.1 ? pick(CAPS) : null) : look.cap;
  const headphones = cap !== null || helmet !== null ? null
    : look.headphones === undefined ? (!look.mature && roll > 0.86 ? pick(PHONES) : null) : look.headphones;
  const glasses = look.glasses ?? random() < (look.mature ? 0.42 : 0.16);
  for (const [part, colour] of [['cap', cap], ['headphones', headphones], ['helmet', helmet]] as const) {
    body.show(part, colour !== null);
    if (colour !== null) { const c = toLinear(colour); body.tint(part, c[0] * 1.6, c[1] * 1.6, c[2] * 1.6); }
  }
  body.show('glasses', glasses);
  if (glasses) { const c = toLinear(pick([0x1a1a1c, 0x4a3426, 0x8a8c90])); body.tint('glasses', c[0], c[1], c[2]); }
  body.show('phone', false);
  if (look.uniform) wearUniform(body, look.uniform);
  body.mesh.scale.setScalar(look.scale ?? 0.97 + random() * 0.06);
  return body;
}
