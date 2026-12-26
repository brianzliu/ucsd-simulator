/** Painted pictures of LionTree Arena: the hardwood, the video board, the small clocks, banners and flags. */
import * as THREE from 'three';
import { markRedrawn } from '../../engine/canvasRelease';

export const HALF_W = 7.62, HALF_L = 14.33, RIM = 12.755, APRON_U = 9.25, APRON_V = 17.5;
export const NAVY = '#14294b', GOLD = '#ffcd00', CARDINAL = '#7e1220';
export const FONT = '"Avenir Next Condensed", "Arial Narrow", "Roboto Condensed", Arial, sans-serif';
const WAVE = '#4f86bd', MAPLE = '#d9b27c';

const board = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  return [canvas, canvas.getContext('2d')!];
};
export const picture = (canvas: HTMLCanvasElement): THREE.CanvasTexture => {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};

/** The three-pronged spear, drawn upright in a box one unit high around the origin. */
export function trident(c: CanvasRenderingContext2D, size: number): void {
  c.save(); c.scale(size, size); c.rotate(0.32); c.beginPath();
  for (const s of [-1, 0, 1]) {
    const x = s * 0.25, top = s ? -0.4 : -0.52;
    c.moveTo(x - 0.045, 0.02); c.lineTo(x - 0.045, top + 0.13); c.lineTo(x - 0.1, top + 0.13); c.lineTo(x, top); c.lineTo(x + 0.1, top + 0.13); c.lineTo(x + 0.045, top + 0.13); c.lineTo(x + 0.045, 0.02); c.closePath();
  }
  c.rect(-0.295, -0.04, 0.59, 0.1); c.moveTo(-0.05, 0.05); c.lineTo(-0.035, 0.52); c.lineTo(0.035, 0.52); c.lineTo(0.05, 0.05); c.closePath();
  c.fill(); c.restore();
}

/** "UC San Diego" in two colours, centred on the origin. */
function wordmark(c: CanvasRenderingContext2D, height: number, uc: string, rest: string): void {
  c.font = `italic 800 ${height}px ${FONT}`; c.textBaseline = 'middle'; c.textAlign = 'left';
  const a = c.measureText('UC').width, b = c.measureText('San Diego').width, gap = height * 0.08, x = -(a + b + gap) / 2;
  c.fillStyle = uc; c.fillText('UC', x, 0); c.fillStyle = rest; c.fillText('San Diego', x + a + gap, 0);
}

export function paintCourt(): THREE.CanvasTexture {
  const S = 116, [canvas, c] = board(Math.round(APRON_V * 2 * S), Math.round(APRON_U * 2 * S));
  // Metres from the middle: x along the length, y across.
  c.translate(canvas.width / 2, canvas.height / 2); c.scale(S, S);
  let seed = 7; const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  c.fillStyle = MAPLE; c.fillRect(-APRON_V, -APRON_U, APRON_V * 2, APRON_U * 2);
  for (let y = -APRON_U; y < APRON_U; y += 0.0572) for (let x = -APRON_V - random() * 1.4; x < APRON_V;) {
    const l = 0.5 + random() * 1.5, k = random();
    c.fillStyle = k > 0.5 ? `rgba(255,226,170,${(k - 0.5) * 0.34})` : `rgba(140,86,34,${(0.5 - k) * 0.3})`;
    c.fillRect(x, y, l, 0.0572); c.fillStyle = 'rgba(84,48,18,0.2)'; c.fillRect(x, y, l, 0.0035); c.fillRect(x, y, 0.004, 0.0572);
    x += l;
  }
  // The navy border, with waves of light blue along the ends.
  c.fillStyle = NAVY;
  c.fillRect(-APRON_V, -APRON_U, APRON_V * 2, APRON_U - HALF_W); c.fillRect(-APRON_V, HALF_W, APRON_V * 2, APRON_U - HALF_W);
  for (const s of [-1, 1]) {
    c.save(); c.scale(s, 1);
    c.fillStyle = NAVY; c.fillRect(HALF_L, -APRON_U, APRON_V - HALF_L, APRON_U * 2);
    c.beginPath(); c.rect(HALF_L, -APRON_U, APRON_V - HALF_L, APRON_U * 2); c.clip();
    for (const [at, wide, colour] of [[2.75, 0.5, WAVE], [2.35, 0.13, '#8fb7dc']] as const) {
      c.strokeStyle = colour; c.lineWidth = wide; c.beginPath();
      for (let y = -APRON_U; y <= APRON_U; y += 0.2) { const x = HALF_L + at + Math.sin(y * 0.85) * 0.28; if (y === -APRON_U) c.moveTo(x, y); else c.lineTo(x, y); }
      c.stroke();
    }
    c.restore();
    c.save(); c.translate(s * (HALF_L + 1.02), 0); c.rotate(s * Math.PI / 2);
    wordmark(c, 1.5, GOLD, '#f6f6f2'); c.fillStyle = '#f6f6f2'; c.translate(-5.2, 0); trident(c, 1.5); c.translate(10.4, 0); trident(c, 1.5);
    c.restore();
  }
  // A pale trident lies under the middle of the floor.
  c.save(); c.fillStyle = 'rgba(120,134,150,0.4)'; c.rotate(0.9); trident(c, 7.4); c.restore();
  c.strokeStyle = NAVY; c.lineWidth = 0.05;
  c.strokeRect(-HALF_L, -HALF_W, HALF_L * 2, HALF_W * 2);
  c.beginPath(); c.moveTo(0, -HALF_W); c.lineTo(0, HALF_W); c.stroke();
  c.beginPath(); c.arc(0, 0, 1.83, 0, 7); c.stroke();
  for (const s of [-1, 1]) {
    c.save(); c.scale(s, 1);
    c.fillStyle = 'rgba(20,41,75,0.08)'; c.fillRect(HALF_L - 5.79, -1.83, 5.79, 3.66);
    c.strokeRect(HALF_L - 5.79, -1.83, 5.79, 3.66);
    c.beginPath(); c.arc(HALF_L - 5.79, 0, 1.83, Math.PI / 2, Math.PI * 1.5); c.stroke();
    c.save(); c.setLineDash([0.36, 0.32]); c.beginPath(); c.arc(HALF_L - 5.79, 0, 1.83, -Math.PI / 2, Math.PI / 2); c.stroke(); c.restore();
    c.beginPath(); c.arc(RIM, 0, 1.22, Math.PI / 2, Math.PI * 1.5); c.stroke();
    const y = HALF_W - 1.02, a = Math.asin(y / 6.75);
    c.beginPath(); c.moveTo(HALF_L, -y); c.lineTo(RIM - Math.cos(a) * 6.75, -y); c.arc(RIM, 0, 6.75, Math.PI + a, Math.PI - a, true); c.lineTo(HALF_L, y); c.stroke();
    for (const k of [2.13, 2.45, 3.36, 4.27, 5.18]) for (const u of [-1, 1]) { c.beginPath(); c.moveTo(HALF_L - k, u * 1.83); c.lineTo(HALF_L - k, u * 1.98); c.stroke(); }
    c.restore();
  }
  wordmark(c, 1.75, '#e8b400', NAVY);
  for (const s of [-1, 1]) { c.save(); c.translate(-s * 4.6, s * (HALF_W + 0.84)); if (s < 0) c.rotate(Math.PI); c.font = `800 1.05px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = GOLD; c.fillText('TRITONS', 0, 0); c.restore(); }
  return picture(canvas);
}

const time = (s: number): string => s < 60 ? s.toFixed(1) : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** The clock over each basket. */
export class ShotClock {
  readonly texture: THREE.CanvasTexture;
  private readonly c: CanvasRenderingContext2D;
  private last = '';
  constructor() { const [canvas, c] = board(128, 128); this.c = c; this.texture = picture(canvas); markRedrawn(this.texture); }
  draw(clock: number, shot: number | null): void {
    const a = time(clock), b = shot === null ? '' : String(Math.max(0, Math.ceil(shot)));
    if (a + b === this.last) return;
    this.last = a + b;
    const { c } = this;
    c.fillStyle = '#0a0c10'; c.fillRect(0, 0, 128, 128); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `800 38px ${FONT}`; c.fillStyle = '#ffb13d'; c.fillText(a, 64, 25); c.font = `800 88px ${FONT}`; c.fillStyle = '#ff4a3a'; c.fillText(b, 64, 86);
    this.texture.needsUpdate = true;
  }
}

const cloth = (canvas: HTMLCanvasElement, glow = 0): THREE.MeshStandardMaterial => { const map = picture(canvas); return new THREE.MeshStandardMaterial({ map, roughness: 0.9, ...glow ? { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow } : {} }); };

export function championBanner(n: number): THREE.MeshStandardMaterial {
  const gold = n % 6 !== 0, [canvas, c] = board(128, 256);
  c.fillStyle = gold ? '#f2c21a' : '#1a3157'; c.fillRect(0, 0, 128, 256); c.fillStyle = gold ? '#1a3157' : '#f2c21a';
  c.textAlign = 'center'; c.font = `800 24px ${FONT}`; c.fillText('TRITONS', 64, 36);
  c.save(); c.translate(64, 92); trident(c, 72); c.restore();
  c.font = `700 18px ${FONT}`; for (let i = 0; i < 5; i++) c.fillRect(28, 150 + i * 18, 72 - (i % 3) * 12, 5);
  return cloth(canvas);
}
export function tridentPanel(): THREE.MeshStandardMaterial {
  const [canvas, c] = board(256, 160);
  c.fillStyle = '#f2c21a'; c.fillRect(0, 0, 256, 160); c.fillStyle = '#1a3157'; c.translate(128, 82); trident(c, 132);
  return cloth(canvas);
}
export function sign(text: string, colour: string, ground: string, w = 1024, h = 128, glow = 0): THREE.MeshStandardMaterial {
  const [canvas, c] = board(w, h);
  c.fillStyle = ground; c.fillRect(0, 0, w, h); c.fillStyle = colour; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${h * 0.72}px ${FONT}`; c.fillText(text, w / 2, h * 0.53, w * 0.94);
  return cloth(canvas, glow);
}
export function flag(kind: 'us' | 'california'): THREE.MeshStandardMaterial {
  const [canvas, c] = board(190, 100);
  if (kind === 'us') {
    for (let i = 0; i < 13; i++) { c.fillStyle = i % 2 ? '#f3f1ec' : '#a5283a'; c.fillRect(0, i * 100 / 13, 190, 100 / 13 + 1); }
    c.fillStyle = '#2c3a68'; c.fillRect(0, 0, 76, 54); c.fillStyle = '#f3f1ec';
    for (let j = 0; j < 9; j++) for (let i = 0; i < (j % 2 ? 5 : 6); i++) c.fillRect(5 + i * 12.6 + (j % 2 ? 6.3 : 0), 4 + j * 5.4, 2.6, 2.6);
  } else {
    c.fillStyle = '#f3f1ec'; c.fillRect(0, 0, 190, 100); c.fillStyle = '#a5283a'; c.fillRect(0, 84, 190, 16);
    c.fillStyle = '#6d4526'; c.beginPath(); c.ellipse(98, 46, 34, 14, 0, 0, 7); c.ellipse(64, 42, 12, 9, 0, 0, 7); c.fill(); for (const x of [72, 84, 112, 124]) c.fillRect(x, 50, 9, 22);
    c.fillStyle = '#3f6b3a'; c.fillRect(58, 70, 80, 5); c.fillStyle = '#a5283a'; c.fillRect(18, 14, 12, 12);
  }
  return cloth(canvas);
}
