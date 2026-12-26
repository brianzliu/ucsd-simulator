/** Everything lettered or drawn in the lobby. All of it is made up for this game. */
import { seededRandom } from '../../game/people/wardrobe';
import { Atlas, FONT, type Draw, type Print } from './atlas';

const PAPER = '#ece8dc', INK = '#26303b', RED = '#8d3b33', BLUE = '#3f6d8f', SAND = '#c9a87a';
type Ink = CanvasRenderingContext2D;
const text = (c: Ink, s: string, x: number, y: number, px: number, color = INK, weight = 400, align: CanvasTextAlign = 'left'): void => { c.font = `${weight} ${px}px ${FONT}`; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillText(s, x, y); };

/** Streamlines round an aerofoil. */
const flow: Draw = (c, w, h) => {
  c.fillStyle = '#17283f'; c.fillRect(0, 0, w, h); c.lineWidth = Math.max(1, h / 260);
  for (let i = 0; i <= 34; i++) {
    const y = (i + 0.5) / 35, off = y - 0.5; c.beginPath();
    for (let x = 0; x <= 1.001; x += 0.02) { const d = (x - 0.42) / 0.26, push = 0.17 * Math.exp(-d * d) * Math.exp(-Math.abs(off) * 5) * (off >= 0 ? 1 : -1.25); c.lineTo(x * w, (y + push + 0.03 * Math.max(0, x - 0.5) * (off < 0 ? 1 : 0.4)) * h); }
    c.strokeStyle = `hsl(${205 - 175 * Math.exp(-Math.abs(off + 0.06) * 9)} 55% ${52 + 14 * Math.exp(-Math.abs(off) * 6)}%)`; c.stroke();
  }
  c.fillStyle = '#e9e4d6'; c.beginPath(); c.moveTo(w * 0.24, h * 0.5); c.bezierCurveTo(w * 0.28, h * 0.4, w * 0.5, h * 0.41, w * 0.7, h * 0.53); c.bezierCurveTo(w * 0.5, h * 0.55, w * 0.27, h * 0.57, w * 0.24, h * 0.5); c.fill();
};
/** Tracks and vias of a circuit board. */
const circuit: Draw = (c, w, h) => {
  const random = seededRandom('tracks'), s = Math.max(10, w / 26); c.fillStyle = '#233f3b'; c.fillRect(0, 0, w, h); c.lineCap = 'round';
  for (let i = 0; i < 70; i++) { let x = Math.round(random() * w / s) * s, y = Math.round(random() * h / s) * s; c.strokeStyle = i % 5 ? '#5f8f7c' : '#c79a5a'; c.lineWidth = s * 0.22; c.beginPath(); c.moveTo(x, y); for (let n = 0; n < 4; n++) { const l = (1 + Math.floor(random() * 4)) * s, d = Math.floor(random() * 4); x += [l, 0, l, -l][d]; y += [0, l, l, l][d]; c.lineTo(x, y); } c.stroke(); c.fillStyle = '#d9c08a'; c.beginPath(); c.arc(x, y, s * 0.26, 0, 7); c.fill(); }
};
/** Contours of a truss under load. */
const truss: Draw = (c, w, h) => {
  c.fillStyle = '#5b2a26'; c.fillRect(0, 0, w, h); const n = Math.max(4, Math.round(h / w * 4)), s = h / n;
  c.lineWidth = w * 0.045; c.lineCap = 'round';
  for (let i = 0; i < n; i++) for (const [x0, y0, x1, y1] of [[0.2, i, 0.8, i + 1], [0.8, i, 0.2, i + 1], [0.2, i, 0.8, i], [0.2, i, 0.2, i + 1], [0.8, i, 0.8, i + 1]]) { c.strokeStyle = `hsl(${12 + ((i * 7 + x1 * 10) % 5) * 9} ${45 + (i % 3) * 8}% ${52 + (i * 11 + y0 * 3) % 22}%)`; c.beginPath(); c.moveTo(x0 * w, y0 * s); c.lineTo(x1 * w, y1 * s); c.stroke(); }
};
/** Terrain or tissue: many nested rings, for the wall of screens. */
const field: Draw = (c, w, h) => {
  c.fillStyle = '#081019'; c.fillRect(0, 0, w, h);
  const random = seededRandom('field'), hills = Array.from({ length: 11 }, () => ({ x: random() * w, y: random() * h, r: h * (0.16 + random() * 0.34), k: 0.5 + random() })), step = 4;
  for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) {
    const v = hills.reduce((sum, p) => sum + p.k * Math.exp(-((x - p.x) ** 2 + (y - p.y) ** 2) / (p.r * p.r)), 0), ring = Math.abs(v * 9 % 1 - 0.5) * 2;
    c.fillStyle = `hsl(${214 - Math.min(v, 1.6) * 24} ${46 - v * 8}% ${8 + Math.min(v, 1.7) * 19 + (ring > 0.8 ? 13 : 0)}%)`; c.fillRect(x, y, step, step);
  }
  c.strokeStyle = 'rgba(240,190,140,0.75)'; c.lineWidth = 2;
  for (let i = 0; i < hills.length - 1; i++) { c.beginPath(); c.moveTo(hills[i].x, hills[i].y); c.lineTo(hills[i + 1].x, hills[i + 1].y); c.stroke(); c.fillStyle = '#f0b888'; c.beginPath(); c.arc(hills[i].x, hills[i].y, 5, 0, 7); c.fill(); }
};
/** The tiled wall: a picture cut by the thin edges of its screens. */
const tiled: Draw = (c, w, h) => { field(c, w, h); c.fillStyle = '#04070b'; for (let i = 0; i <= 7; i++) c.fillRect(i * w / 7 - 3, 0, 6, h); for (let i = 0; i <= 4; i++) c.fillRect(0, i * h / 4 - 3, w, 6); };

/** A research poster: title, columns of text, a chart and a picture. */
const poster = (title: string, art: Draw, tint: string): Draw => (c, w, h) => {
  c.fillStyle = PAPER; c.fillRect(0, 0, w, h); c.fillStyle = tint; c.fillRect(0, 0, w, h * 0.15);
  text(c, title, w * 0.04, h * 0.1, h * 0.052, '#f4f1e8', 700);
  c.save(); c.beginPath(); c.rect(w * 0.36, h * 0.2, w * 0.3, h * 0.4); c.clip(); c.translate(w * 0.36, h * 0.2); art(c, w * 0.3, h * 0.4); c.restore();
  c.fillStyle = 'rgba(38,48,59,0.55)';
  for (const x of [0.04, 0.7]) for (let i = 0; i < 22; i++) if (i % 8 !== 7) c.fillRect(w * x, h * (0.21 + i * 0.033), w * (0.26 - (i * 7 % 4) * 0.02), h * 0.012);
  for (let i = 0; i < 7; i++) { c.fillStyle = i % 2 ? tint : SAND; const b = h * (0.08 + (i * 5 % 7) * 0.028); c.fillRect(w * (0.38 + i * 0.038), h * 0.92 - b, w * 0.026, b); }
};
const notice = (head: string, lines: readonly string[], tint: string): Draw => (c, w, h) => { c.fillStyle = PAPER; c.fillRect(0, 0, w, h); c.fillStyle = tint; c.fillRect(0, 0, w, h * 0.2); text(c, head, w * 0.07, h * 0.14, w * 0.1, '#f4f1e8', 700); lines.forEach((l, i) => text(c, l, w * 0.07, h * (0.33 + i * 0.105), w * 0.062, INK, i ? 400 : 600)); };
const directory: Draw = (c, w, h) => {
  c.fillStyle = '#23272d'; c.fillRect(0, 0, w, h); text(c, 'Jacobs Hall', w * 0.07, h * 0.085, w * 0.1, '#f3f1ea', 700);
  const rows = [['7', 'Fallen Star', 'Roof garden'], ['4', 'Offices', 'Seminar rooms'], ['3', 'Research labs', 'Clean room'], ['2', 'Study landing', 'Teaching labs'], ['1', 'Maker space', 'Lounge, Student projects']];
  rows.forEach(([n, a, b], i) => { const y = h * (0.21 + i * 0.158); c.fillStyle = i ? '#3a4048' : RED; c.fillRect(w * 0.07, y - h * 0.055, w * 0.13, h * 0.1); text(c, n, w * 0.135, y + h * 0.018, w * 0.09, '#f3f1ea', 700, 'center'); text(c, a, w * 0.25, y - h * 0.008, w * 0.066, '#f3f1ea', 600); text(c, b, w * 0.25, y + h * 0.034, w * 0.05, '#b9bec4'); });
};
const history: Draw = (c, w, h) => {
  c.fillStyle = PAPER; c.fillRect(0, 0, w, h); text(c, 'Building things since the 1960s', w * 0.03, h * 0.24, h * 0.15, INK, 700);
  c.fillStyle = RED; c.fillRect(w * 0.03, h * 0.58, w * 0.94, h * 0.018);
  [['First labs', 'on the mesa'], ['A school', 'of engineering'], ['This hall', 'opens'], ['New lobby', 'and screens'], ['The house lands', 'on the roof']].forEach(([a, b], i) => { const x = w * (0.04 + i * 0.193); c.beginPath(); c.arc(x + 10, h * 0.589, h * 0.035, 0, 7); c.fillStyle = i === 4 ? BLUE : RED; c.fill(); text(c, a, x, h * 0.76, h * 0.082, INK, 700); text(c, b, x, h * 0.87, h * 0.07); });
};
const board: Draw = (c, w, h) => {
  c.fillStyle = '#eceeed'; c.fillRect(0, 0, w, h); const random = seededRandom('board');
  text(c, 'DESIGN REVIEW FRI', w * 0.05, h * 0.16, h * 0.1, BLUE, 600); text(c, 'm = 4.2 kg   F.S. = 2.1', w * 0.05, h * 0.3, h * 0.07, '#8d3b33');
  c.lineWidth = 3; c.strokeStyle = INK; c.strokeRect(w * 0.55, h * 0.3, w * 0.3, h * 0.35); c.beginPath(); c.moveTo(w * 0.55, h * 0.65); c.lineTo(w * 0.7, h * 0.3); c.lineTo(w * 0.85, h * 0.65); c.moveTo(w * 0.7, h * 0.65); c.lineTo(w * 0.7, h * 0.85); c.stroke();
  for (let i = 0; i < 6; i++) { c.fillStyle = ['#e2c766', '#d98f7c', '#8fb9c9'][i % 3]; c.fillRect(w * (0.06 + (i % 3) * 0.13), h * (0.42 + Math.floor(i / 3) * 0.24), h * 0.19, h * 0.19); c.fillStyle = INK; for (let l = 0; l < 3; l++) c.fillRect(w * (0.07 + (i % 3) * 0.13), h * (0.47 + Math.floor(i / 3) * 0.24 + l * 0.04), h * (0.08 + random() * 0.07), 2); }
};
const status: Draw = (c, w, h) => { c.fillStyle = '#10161d'; c.fillRect(0, 0, w, h); text(c, 'Maker space', w * 0.05, h * 0.16, h * 0.1, '#eef0f0', 700); [['Printers', '11 of 16 busy'], ['Laser cutters', '1 free'], ['CNC router', 'Training at 3 pm'], ['Solder benches', '4 free'], ['Flight cage', 'In use']].forEach(([a, b], i) => { text(c, a, w * 0.05, h * (0.34 + i * 0.135), h * 0.075, '#cfd6da'); text(c, b, w * 0.95, h * (0.34 + i * 0.135), h * 0.075, i % 2 ? '#8fc7a5' : '#e0b47a', 600, 'right'); }); };

export interface Prints { paper: Atlas; screens: Atlas; banners: Print[]; posters: Print[]; notices: Print[]; directory: Print; history: Print; whiteboard: Print; wall: Print; status: Print; strip: Print; sign(words: string, ink?: string, back?: string): Print }
export function buildPrints(): Prints {
  const paper = new Atlas(2048, 2048), screens = new Atlas(1536, 1024);
  const made = {
    paper, screens,
    banners: [flow, circuit, truss].map((draw) => paper.print(250, 760, draw)),
    directory: paper.print(400, 640, directory), whiteboard: paper.print(560, 380, board),
    posters: ([['Soft grippers for tide pools', flow, '#3f6d8f'], ['Printed bridges, tested', truss, '#7c3a33'], ['Sensors on a kelp line', circuit, '#2f5f58'], ['Quieter rotor blades', flow, '#54506f'], ['Batteries that bend', circuit, '#8a6a3a'], ['Walls that ride out quakes', truss, '#3a4f5c']] as const).map(([a, b, t]) => paper.print(336, 229, poster(a, b, t))),
    history: paper.print(1500, 250, history),
    notices: ([['Lab safety', ['Glasses on.', 'Hair tied back.', 'Closed shoes.', 'Never work alone.', 'Ask. We like questions.'], RED], ['Team wanted', ['Rocket propulsion', 'Tuesday 6 pm', 'Maker space', 'No experience needed'], BLUE], ['Project expo', ['Week 10, Friday', 'Lobby and mall', 'Free noodles', 'while they last'], '#4c6b4a']] as const).map(([a, l, t]) => paper.print(230, 310, notice(a, l, t))),
    wall: screens.print(1530, 640, tiled), status: screens.print(560, 340, status), strip: screens.print(300, 64, (c, w, h) => { c.fillStyle = '#10161d'; c.fillRect(0, 0, w, h); text(c, 'Roof   7', w / 2, h * 0.7, h * 0.6, '#e9b37a', 600, 'center'); }),
  };
  return { ...made, sign: (words, ink, back) => paper.words(words, ink, back) };
}
