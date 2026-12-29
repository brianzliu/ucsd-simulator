/** Family pictures, children's drawings, cut paper and the rug. All drawn here; nobody in them exists. */
import type { Atlas, Draw, Print } from '../jacobs/atlas';
import { seededRandom } from '../../game/people/wardrobe';

type Ink = CanvasRenderingContext2D;
const oval = (c: Ink, x: number, y: number, rx: number, ry: number, colour: string, turn = 0): void => { c.fillStyle = colour; c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, 7); c.fill(); };
interface Sitter { skin: string; hair: string; top: string; long?: boolean; beard?: boolean; hat?: boolean; baby?: boolean; glasses?: boolean }
const PEOPLE: readonly Sitter[] = [
  { skin: '#d9b08c', hair: '#4a3526', top: '#6d7f8c', long: true }, { skin: '#8d6044', hair: '#241b17', top: '#a37a55' }, { skin: '#e2c2a4', hair: '#b9b3a6', top: '#7c5550', glasses: true }, { skin: '#c99a72', hair: '#2e2521', top: '#7f8c74', beard: true },
  { skin: '#e3c3a6', hair: '#9a6a3a', top: '#b9a06a', baby: true }, { skin: '#a87552', hair: '#2b211c', top: '#d9cbb0', baby: true }, { skin: '#dcb592', hair: '#6d4a30', top: '#58708a', hat: true }, { skin: '#c08a63', hair: '#33261f', top: '#a8655a', long: true },
];
function person(c: Ink, { skin, hair, top, long, beard, hat, baby, glasses }: Sitter, x: number, y: number, s: number): void {
  if (long) { oval(c, x, y + s * 0.12, s * 0.36, s * 0.46, hair); }
  c.fillStyle = top; c.beginPath(); c.moveTo(x - s * 0.62, y + s * 1.3); c.quadraticCurveTo(x - s * 0.58, y + s * 0.48, x, y + s * 0.46); c.quadraticCurveTo(x + s * 0.58, y + s * 0.48, x + s * 0.62, y + s * 1.3); c.fill();
  c.fillStyle = skin; c.fillRect(x - s * 0.1, y + s * 0.2, s * 0.2, s * 0.34); oval(c, x, y, s * 0.27, s * (baby ? 0.29 : 0.34), skin);
  c.save(); c.beginPath(); c.ellipse(x, y, s * 0.3, s * 0.37, 0, 0, 7); c.clip(); c.fillStyle = hair; if (baby) c.fillRect(x - s * 0.1, y - s * 0.4, s * 0.2, s * 0.17); else { c.fillRect(x - s * 0.4, y - s * 0.4, s * 0.8, s * 0.22); c.fillRect(x - s * 0.4, y - s * 0.3, s * 0.14, s * 0.3); c.fillRect(x + s * 0.26, y - s * 0.3, s * 0.14, s * 0.3); } if (beard) c.fillRect(x - s * 0.4, y + s * 0.15, s * 0.8, s * 0.3); c.restore();
  if (hat) { oval(c, x, y - s * 0.24, s * 0.46, s * 0.08, '#c9b27c'); c.fillStyle = '#c9b27c'; c.fillRect(x - s * 0.24, y - s * 0.48, s * 0.48, s * 0.24); }
  for (const k of [-1, 1]) { oval(c, x + k * s * 0.1, y, s * 0.026, s * 0.03, '#2b2320'); if (glasses) { c.strokeStyle = '#4b443c'; c.lineWidth = s * 0.02; c.beginPath(); c.arc(x + k * s * 0.1, y, s * 0.075, 0, 7); c.stroke(); } }
  c.strokeStyle = '#8b4f42'; c.lineWidth = s * 0.025; c.beginPath(); c.arc(x, y + s * 0.07, s * 0.1, 0.35, 2.8); c.stroke();
}
const mount = (c: Ink, w: number, h: number, back: string): void => { c.fillStyle = '#e9e2d0'; c.fillRect(0, 0, w, h); const e = w * 0.09; c.beginPath(); c.rect(e, e, w - e * 2, h - e * 2); c.clip(); c.fillStyle = back; c.fillRect(0, 0, w, h); };
const portrait = (who: readonly number[], back: string): Draw => (c, w, h) => { mount(c, w, h, back); oval(c, w * 0.5, h * 0.35, w * 0.5, h * 0.34, 'rgba(255,244,220,0.18)'); const n = who.length, s = Math.min(w / (n * 0.86), h * 0.62); who.forEach((i, k) => person(c, PEOPLE[i], w * (k + 0.5) / n * 0.86 + w * 0.07, h * (0.42 + (k % 2) * 0.05), s * 0.92)); };
const lighthouse: Draw = (c, w, h) => { mount(c, w, h, '#a9bfc6'); c.fillStyle = '#54707c'; c.fillRect(0, h * 0.6, w, h); oval(c, w * 0.68, h * 0.72, w * 0.4, h * 0.16, '#6f6c55'); c.fillStyle = '#ece4d2'; c.beginPath(); c.moveTo(w * 0.6, h * 0.62); c.lineTo(w * 0.64, h * 0.24); c.lineTo(w * 0.74, h * 0.24); c.lineTo(w * 0.78, h * 0.62); c.fill(); c.fillStyle = '#a5503f'; c.fillRect(w * 0.627, h * 0.36, w * 0.128, h * 0.08); c.fillRect(w * 0.63, h * 0.17, w * 0.12, h * 0.07); c.fillStyle = '#f1ead9'; c.beginPath(); c.moveTo(w * 0.25, h * 0.66); c.lineTo(w * 0.25, h * 0.42); c.lineTo(w * 0.4, h * 0.64); c.fill(); c.fillStyle = '#5b3d2c'; c.fillRect(w * 0.19, h * 0.67, w * 0.22, h * 0.03); };
const cottage: Draw = (c, w, h) => { mount(c, w, h, '#c4d2d0'); c.fillStyle = '#7d9063'; c.fillRect(0, h * 0.68, w, h); c.fillStyle = '#6f93aa'; c.fillRect(w * 0.28, h * 0.42, w * 0.44, h * 0.32); c.fillStyle = '#4a4744'; c.beginPath(); c.moveTo(w * 0.23, h * 0.43); c.lineTo(w * 0.5, h * 0.2); c.lineTo(w * 0.77, h * 0.43); c.fill(); c.fillStyle = '#f0e9d8'; for (const x of [0.34, 0.58]) c.fillRect(w * x, h * 0.49, w * 0.09, h * 0.1); c.fillStyle = '#8c4a3d'; c.fillRect(w * 0.47, h * 0.55, w * 0.08, h * 0.19); c.fillRect(w * 0.6, h * 0.2, w * 0.06, h * 0.13); };
const dog: Draw = (c, w, h) => { mount(c, w, h, '#8b9a7c'); oval(c, w * 0.5, h * 0.86, w * 0.3, h * 0.26, '#a87b4a'); oval(c, w * 0.5, h * 0.48, w * 0.2, h * 0.2, '#b98a55'); for (const s of [-1, 1]) { oval(c, w * (0.5 + s * 0.2), h * 0.48, w * 0.07, h * 0.17, '#7a5532', -s * 0.3); oval(c, w * (0.5 + s * 0.08), h * 0.44, w * 0.018, w * 0.02, '#221a15'); } oval(c, w * 0.5, h * 0.55, w * 0.09, h * 0.07, '#dcc49c'); oval(c, w * 0.5, h * 0.52, w * 0.035, h * 0.022, '#221a15'); };
const boat: Draw = (c, w, h) => { mount(c, w, h, '#d6c6a2'); c.fillStyle = '#6d8791'; c.fillRect(0, h * 0.62, w, h); c.fillStyle = '#6b4a35'; c.beginPath(); c.moveTo(w * 0.2, h * 0.64); c.lineTo(w * 0.82, h * 0.64); c.lineTo(w * 0.72, h * 0.76); c.lineTo(w * 0.28, h * 0.76); c.fill(); person(c, PEOPLE[6], w * 0.42, h * 0.42, h * 0.24); person(c, PEOPLE[4], w * 0.62, h * 0.5, h * 0.18); c.fillStyle = '#6b4a35'; c.fillRect(w * 0.24, h * 0.64, w * 0.54, h * 0.1); };
/** A profile cut from black paper. */
const profile = (flip: boolean): Draw => (c, w, h) => { mount(c, w, h, '#e4dac2'); if (flip) { c.translate(w, 0); c.scale(-1, 1); } c.fillStyle = '#1f1c1a'; c.beginPath(); c.moveTo(w * 0.28, h * 0.84); c.quadraticCurveTo(w * 0.36, h * 0.7, w * 0.42, h * 0.64); c.quadraticCurveTo(w * 0.26, h * 0.5, w * 0.32, h * 0.32); c.quadraticCurveTo(w * 0.42, h * 0.18, w * 0.6, h * 0.24); c.quadraticCurveTo(w * 0.68, h * 0.3, w * 0.66, h * 0.4); c.lineTo(w * 0.72, h * 0.48); c.lineTo(w * 0.66, h * 0.5); c.lineTo(w * 0.67, h * 0.55); c.lineTo(w * 0.64, h * 0.58); c.quadraticCurveTo(w * 0.62, h * 0.65, w * 0.54, h * 0.64); c.quadraticCurveTo(w * 0.56, h * 0.74, w * 0.72, h * 0.84); c.fill(); };
/** Crayon on paper: the house in the sky, and a cat. */
const crayon = (what: 'house' | 'cat' | 'rocket'): Draw => (c, w, h) => {
  c.fillStyle = '#f3efe2'; c.fillRect(0, 0, w, h); c.lineWidth = w * 0.022; c.lineCap = c.lineJoin = 'round'; const line = (colour: string, ...p: number[]): void => { c.strokeStyle = colour; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i] * w, p[i + 1] * h); c.stroke(); };
  if (what === 'house') { c.save(); c.translate(w * 0.05, h * 0.12); c.rotate(-0.16); line('#4d83ad', 0.3, 0.5, 0.3, 0.8, 0.7, 0.8, 0.7, 0.5); line('#a8483c', 0.24, 0.52, 0.5, 0.3, 0.76, 0.52, 0.24, 0.52); line('#6b4a35', 0.46, 0.8, 0.46, 0.64, 0.55, 0.64, 0.55, 0.8); c.restore(); line('#6d8f4e', 0.05, 0.94, 0.3, 0.9, 0.6, 0.95, 0.95, 0.9); c.strokeStyle = '#dba63c'; c.beginPath(); c.arc(w * 0.84, h * 0.16, w * 0.09, 0, 7); c.stroke(); }
  if (what === 'cat') { c.strokeStyle = '#b06a34'; c.beginPath(); c.arc(w * 0.4, h * 0.4, w * 0.17, 0, 7); c.stroke(); line('#b06a34', 0.27, 0.32, 0.26, 0.16, 0.36, 0.25); line('#b06a34', 0.45, 0.24, 0.55, 0.16, 0.54, 0.33); c.beginPath(); c.ellipse(w * 0.55, h * 0.7, w * 0.26, h * 0.16, 0, 0, 7); c.stroke(); line('#b06a34', 0.8, 0.66, 0.9, 0.5, 0.86, 0.38); line('#3d3a36', 0.35, 0.38, 0.35, 0.4); line('#3d3a36', 0.45, 0.38, 0.45, 0.4); line('#c26a68', 0.37, 0.47, 0.4, 0.49, 0.44, 0.47); }
  if (what === 'rocket') { line('#5a5f8f', 0.4, 0.72, 0.4, 0.34, 0.5, 0.14, 0.6, 0.34, 0.6, 0.72, 0.4, 0.72); line('#a8483c', 0.4, 0.58, 0.28, 0.78, 0.4, 0.72); line('#a8483c', 0.6, 0.58, 0.72, 0.78, 0.6, 0.72); line('#dba63c', 0.44, 0.76, 0.42, 0.9); line('#dba63c', 0.5, 0.76, 0.5, 0.96); line('#dba63c', 0.56, 0.76, 0.58, 0.9); }
};

/** Persian-style rug, drawn a quarter at a time. */
export const rug: Draw = (c, w, h) => {
  const ground = '#7c3f38', blue = '#38495e', cream = '#d6c7a5', gold = '#a98a52';
  c.fillStyle = ground; c.fillRect(0, 0, w, h);
  for (const [i, colour] of [cream, blue, gold, ground].entries()) { const e = [0.02, 0.035, 0.13, 0.145][i] * h; c.fillStyle = colour; c.fillRect(e, e, w - e * 2, h - e * 2); }
  const flower = (x: number, y: number, s: number, a: string, b: string): void => { for (let i = 0; i < 8; i++) oval(c, x + Math.sin(i * 0.785) * s, y + Math.cos(i * 0.785) * s, s * 0.42, s * 0.42, a); oval(c, x, y, s * 0.5, s * 0.5, b); };
  const n = 22, m = 14, e = h * 0.083;
  for (let i = 0; i < n; i++) for (const y of [e, h - e]) flower(e + (w - e * 2) * i / (n - 1), y, h * 0.019, i % 2 ? cream : gold, ground);
  for (let i = 1; i < m - 1; i++) for (const x of [e, w - e]) flower(x, e + (h - e * 2) * i / (m - 1), h * 0.019, i % 2 ? cream : gold, ground);
  for (const [rx, ry, colour] of [[0.3, 0.34, blue], [0.27, 0.3, cream], [0.25, 0.275, blue], [0.13, 0.15, ground], [0.11, 0.125, gold]] as const) { c.fillStyle = colour; c.beginPath(); for (let i = 0; i <= 96; i++) { const a = i / 96 * Math.PI * 2, k = 1 + 0.07 * Math.cos(a * 16); c.lineTo(w / 2 + Math.cos(a) * w * rx * k, h / 2 + Math.sin(a) * h * ry * k); } c.fill(); }
  const random = seededRandom('rug'); for (let i = 0; i < 46; i++) { const x = w * (0.13 + random() * 0.37), y = h * (0.2 + random() * 0.3), s = h * (0.009 + random() * 0.012), a = random() < 0.5 ? cream : gold; for (const px of [x, w - x]) for (const py of [y, h - y]) flower(px, py, s, a, blue); }
  for (let y = 0; y < h; y += 3) { c.fillStyle = `rgba(20,12,8,${0.05 + (y % 9) * 0.008})`; c.fillRect(0, y, w, 1); }
};
/** The mat at the door and a page of the notepad. */
const welcome: Draw = (c, w, h) => { c.fillStyle = '#8b7450'; c.fillRect(0, 0, w, h); c.strokeStyle = '#3b3126'; c.lineWidth = h * 0.05; c.strokeRect(h * 0.09, h * 0.09, w - h * 0.18, h - h * 0.18); c.font = `600 ${h * 0.34}px Georgia, serif`; c.fillStyle = '#3b3126'; c.textAlign = 'center'; c.fillText('Mind the floor', w / 2, h * 0.6); };

export interface Album { portraits: Print[]; scenes: Print[]; cuts: Print[]; drawings: Print[]; rug: Print; mat: Print }
export function printAlbum(paper: Atlas): Album {
  const P = (who: readonly number[], back: string, w = 200, h = 250): Print => paper.print(w, h, portrait(who, back));
  const rugs = paper.print(1100, 720, rug), mat = paper.print(400, 230, welcome);
  return { rug: rugs, mat,
    portraits: [P([0], '#7c8a86'), P([1], '#9a8a6d'), P([2], '#6f7b69'), P([4], '#a7b4b0'), P([5], '#b8a48a'), P([3], '#6e7683'), P([0, 3], '#8f8570', 300, 230), P([2, 7, 1], '#77837a', 330, 230), P([4, 5], '#a99d85', 280, 230), P([7], '#8c7a72')],
    scenes: [lighthouse, cottage, dog, boat].map((d) => paper.print(300, 230, d)), cuts: [false, true].map((f) => paper.print(150, 190, profile(f))), drawings: (['house', 'cat', 'rocket'] as const).map((d) => paper.print(190, 240, crayon(d))) };
}
