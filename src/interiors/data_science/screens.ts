/** What is written and drawn in the building. All of it is made up for the game, apart from the name of the institute. */
import * as THREE from 'three';
import { seededRandom } from '../../game/people/wardrobe';
import { canvas, plain, poster } from '../finishes';

type Ink = CanvasRenderingContext2D;
export const SANS = '"Helvetica Neue", Arial, sans-serif';
const MONO = 'Menlo, Consolas, monospace', HAND = '"Chalkboard SE", "Bradley Hand", "Comic Sans MS", cursive', TINTS = ['#4f9a9a', '#b98f3a', '#23405e', '#b0563f'] as const;
const text = (ink: Ink, what: string, x: number, y: number, font: string, color: string): void => { ink.font = font; ink.fillStyle = color; ink.fillText(what, x, y); };
const dot = (ink: Ink, x: number, y: number, r: number, color: string): void => { ink.fillStyle = color; ink.beginPath(); ink.arc(x, y, r, 0, 7); ink.fill(); };
/** Bell-shaped chance between about -3 and 3. */
export const bell = (random: () => number): number => { let s = 0; for (let i = 0; i < 6; i++) s += random(); return (s - 3) * 1.41; };

/** Dark panel pierced by dots of many sizes and lit from behind, like the sign at the corner of the building. `w` by `h` metres. */
export function halftone(w: number, h: number): THREE.MeshStandardMaterial {
  const px = 230, step = 0.115, lit = canvas(Math.round(w * px), Math.round(h * px), (ink, cw, ch) => {
    ink.fillStyle = '#33373b'; ink.fillRect(0, 0, cw, ch);
    for (let r = 0; r * step < h; r++) for (let c = 0; c * step < w; c++) {
      const x = (c + 0.5) * step, y = (r + 0.5) * step, up = h - y;
      // Room for the name of the institute.
      if (up > 2.02 && up < 3.12 && x > 0.35 && x < w - 0.9) continue;
      const wave = Math.sin(x * 1.5 + Math.sin(y * 0.9) * 1.4) + Math.sin(y * 1.9 - x * 0.55 + 1.2) + Math.sin((x + y) * 0.7), size = Math.max(0, Math.min(1, 0.5 + wave * 0.24));
      if (size < 0.1) continue;
      const warm = Math.max(0, 1 - Math.abs(up - 1.1) / 1.3);
      dot(ink, x * px, y * px, (0.012 + size * 0.036) * px, `rgb(${Math.round(214 + warm * 41)},${Math.round(219 + warm * 4)},${Math.round(218 - warm * 62)})`);
    }
    ink.textBaseline = 'middle';
    text(ink, 'HALICIOĞLU', 0.42 * px, (h - 2.86) * px, `600 ${0.4 * px}px ${SANS}`, '#f4f2ea');
    text(ink, 'DATA SCIENCE INSTITUTE', 0.42 * px, (h - 2.34) * px, `600 ${0.4 * px}px ${SANS}`, '#f4f2ea');
  });
  return plain(0xffffff, 0.6, { map: lit, emissive: 0xffffff, emissiveMap: lit, emissiveIntensity: 0.4 });
}

/** A graph of black nodes and lines on white, for the square column by the doors. All four sides, one after another, so the lines run round it. */
export const network = (): THREE.MeshStandardMaterial => poster(1024, 1741, (ink, w, h) => {
  const random = seededRandom('network'), nodes: [x: number, y: number, r: number][] = [];
  ink.fillStyle = '#efece4'; ink.fillRect(0, 0, w, h);
  for (let tries = 0; nodes.length < 46 && tries < 4000; tries++) { const n: [number, number, number] = [random() * w, 30 + random() * (h - 60), 9 + random() ** 3 * 46]; if (nodes.every(([x, y, r]) => Math.hypot(Math.min(Math.abs(x - n[0]), w - Math.abs(x - n[0])), y - n[1]) > r + n[2] + 46)) nodes.push(n); }
  ink.strokeStyle = '#24272b';
  nodes.forEach(([x, y], i) => {
    const near = nodes.map((n, j) => { let dx = n[0] - x; if (dx > w / 2) dx -= w; if (dx < -w / 2) dx += w; return { j, dx, dy: n[1] - y, d: Math.hypot(dx, n[1] - y) }; }).filter(({ j }) => j !== i).sort((a, b) => a.d - b.d).slice(0, 3);
    for (const { j, dx, dy } of near) { ink.lineWidth = 3 + (i + j) % 3 * 2; for (const o of [-w, 0, w]) { ink.beginPath(); ink.moveTo(x + o, y); ink.lineTo(x + dx + o, y + dy); ink.stroke(); } }
  });
  nodes.forEach(([x, y, r], i) => { for (const o of [-w, 0, w]) { dot(ink, x + o, y, r, i % 9 === 2 ? TINTS[0] : '#24272b'); if (r > 24) dot(ink, x + o, y, r * 0.45, '#efece4'); } });
});

const glowing = (w: number, h: number, strength: number, draw: (ink: Ink, w: number, h: number) => void): THREE.MeshStandardMaterial => poster(w, h, draw, strength);
/** Upright screen beside the way in. */
export const today = (): THREE.MeshStandardMaterial => glowing(576, 1024, 0.8, (ink, w, h) => {
  ink.fillStyle = '#16293c'; ink.fillRect(0, 0, w, h); text(ink, 'Today', 44, 104, `700 74px ${SANS}`, '#f3f0e8'); ink.fillStyle = TINTS[1]; ink.fillRect(44, 134, 90, 7);
  [['10:00', 'Probability by hand', 'Room 116'], ['12:30', 'Learning from few examples', 'Seminar, Room 123'], ['14:00', 'Tutor hours', 'Room 155'], ['15:00', 'Poster session', 'Room 123'], ['17:30', 'Data for good, student club', 'Second floor']].forEach(([when, what, where], i) => { const y = 226 + i * 158; text(ink, when, 44, y, `600 34px ${MONO}`, '#e3be74'); text(ink, what, 44, y + 46, `600 35px ${SANS}`, '#f3f0e8'); text(ink, where, 44, y + 86, `30px ${SANS}`, '#9ccaca'); });
});
/** Slide of the seminar: points, two ways to fit them. */
export const slide = (): THREE.MeshStandardMaterial => glowing(1400, 660, 0.95, (ink, w, h) => {
  const random = seededRandom('slide'), px = (x: number): number => 760 + x * 580, py = (y: number): number => 540 - y * 390;
  ink.fillStyle = '#f7f6f1'; ink.fillRect(0, 0, w, h); ink.fillStyle = '#23405e'; ink.fillRect(0, 0, 26, h);
  text(ink, 'Few examples,', 80, 130, `700 66px ${SANS}`, '#1d2c3c'); text(ink, 'honest answers', 80, 205, `700 66px ${SANS}`, '#1d2c3c');
  ['Nine points, two stories', 'Which one would you bet on?', 'Say how sure you are'].forEach((row, i) => { dot(ink, 94, 316 + i * 76, 8, TINTS[1]); text(ink, row, 122, 328 + i * 76, `36px ${SANS}`, '#3b4753'); });
  ink.strokeStyle = '#8b949c'; ink.lineWidth = 3; ink.beginPath(); ink.moveTo(px(0), py(1)); ink.lineTo(px(0), py(0)); ink.lineTo(px(1), py(0)); ink.stroke();
  const at = (x: number): number => 0.2 + 0.55 * x; ink.fillStyle = 'rgba(79,154,154,.22)'; ink.beginPath(); for (let i = 0; i <= 20; i++) ink.lineTo(px(i / 20), py(at(i / 20) + 0.09 + Math.abs(i / 20 - 0.5) * 0.16)); for (let i = 20; i >= 0; i--) ink.lineTo(px(i / 20), py(at(i / 20) - 0.09 - Math.abs(i / 20 - 0.5) * 0.16)); ink.fill();
  const seen = Array.from({ length: 9 }, (_, i): [number, number] => { const x = 0.06 + i * 0.11; return [x, at(x) + bell(random) * 0.07]; });
  ink.strokeStyle = TINTS[0]; ink.lineWidth = 7; ink.beginPath(); ink.moveTo(px(0), py(at(0))); ink.lineTo(px(1), py(at(1))); ink.stroke();
  ink.strokeStyle = TINTS[3]; ink.lineWidth = 4; ink.setLineDash([14, 9]); ink.beginPath(); seen.forEach(([x, y], i) => { const next = seen[i + 1]; if (!i) ink.moveTo(px(x), py(y)); if (next) { const mid = (x + next[0]) / 2, k = i % 2 ? 0.2 : -0.18; ink.quadraticCurveTo(px(mid), py((y + next[1]) / 2 + k), px(next[0]), py(next[1])); } }); ink.stroke(); ink.setLineDash([]);
  for (const [x, y] of seen) dot(ink, px(x), py(y), 12, '#1d2c3c');
});

/** Conference posters, painted next to each other on one sheet. `Kit.hang` shows them singly through `piece`. */
export const POSTERS = 4;
export const research = (): THREE.MeshStandardMaterial => poster(2048, 724, (ink, w, h) => {
  const random = seededRandom('posters'), pw = w / POSTERS;
  [['Whales in the noise', 'Finding calls in ten years of hydrophones'], ['Who gets the loan?', 'Auditing a scoring model'], ['Bus or walk?', 'Eighteen thousand campus trips'], ['Reading old weather', 'Ship logs from 1890 to 1920']].forEach(([title, sub], i) => {
    const x = i * pw, color = TINTS[i]; ink.save(); ink.beginPath(); ink.rect(x, 0, pw, h); ink.clip();
    ink.fillStyle = '#f5f3ec'; ink.fillRect(x, 0, pw, h); ink.fillStyle = color; ink.fillRect(x, 0, pw, 118); text(ink, title, x + 22, 54, `700 42px ${SANS}`, '#ffffff'); text(ink, sub, x + 22, 96, `23px ${SANS}`, '#eceade');
    const lines = (lx: number, ly: number, n: number, wide: number): void => { ink.fillStyle = 'rgba(45,52,60,.5)'; for (let k = 0; k < n; k++) ink.fillRect(lx, ly + k * 14, wide * (0.75 + random() * 0.25), 4); };
    for (const [cx, cy] of [[22, 142], [22, 420], [264, 420]]) { ink.fillStyle = color; ink.fillRect(x + cx, cy, 130, 9); lines(x + cx, cy + 24, 8, 216); }
    ink.fillStyle = '#ffffff'; ink.fillRect(x + 264, 142, 226, 250); ink.strokeStyle = color; ink.lineWidth = 5;
    if (i === 0) for (let k = 0; k < 900; k++) { const t = random(), f = random(), on = Math.abs(f - 0.5 - Math.sin(t * 9) * 0.2) < 0.07; ink.fillStyle = on ? color : 'rgba(35,64,94,.13)'; ink.fillRect(x + 268 + t * 214, 146 + f * 240, 7, 5); }
    else if (i === 1) for (let k = 0; k < 6; k++) { ink.fillStyle = k % 2 ? color : '#a9b2b8'; const tall = 50 + random() * 150; ink.fillRect(x + 282 + k * 34, 376 - tall, 26, tall); }
    else if (i === 2) for (let k = 0; k < 90; k++) dot(ink, x + 377 + bell(random) * 40, 267 + bell(random) * 42, 6, k % 3 ? color : TINTS[1]);
    else for (let k = 0; k < 3; k++) { ink.beginPath(); for (let t = 0; t <= 20; t++) ink.lineTo(x + 276 + t * 10, 230 + k * 60 + Math.sin(t * 0.7 + k) * 22 + random() * 10); ink.stroke(); }
    ink.fillStyle = '#ffffff'; ink.fillRect(x + 22, 580, 468, 120); for (let k = 0; k < 14; k++) { ink.fillStyle = color; const tall = 100 * Math.exp(-((k - 7) ** 2) / 12); ink.fillRect(x + 40 + k * 32, 695 - tall, 26, tall); }
    ink.restore();
  });
});
/** Board that shows only part `i` of `of` of a wide picture, so several hang from one material. */
export function piece(i: number, of: number): THREE.PlaneGeometry {
  const plane = new THREE.PlaneGeometry(1, 1), uv = plane.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setX(k, (uv.getX(k) + i) / of);
  return plane;
}

/** Whiteboard of 3 to 1. */
export const whiteboard = (which: 'bayes' | 'tree'): THREE.MeshStandardMaterial => poster(1500, 500, (ink, w, h) => {
  const random = seededRandom(which), BLUE = '#24508a', RED = '#b03c30', GREEN = '#2f6b48', BLACK = '#262a2f';
  const say = (what: string, x: number, y: number, color = BLACK, size = 32): void => text(ink, what, x, y, `${size}px ${HAND}`, color);
  const line = (color: string, ...at: [number, number][]): void => { ink.strokeStyle = color; ink.lineWidth = 4; ink.beginPath(); for (const [x, y] of at) ink.lineTo(x, y); ink.stroke(); };
  ink.fillStyle = '#f3f4f1'; ink.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) { ink.fillStyle = `rgba(80,100,130,${0.01 + random() * 0.03})`; ink.fillRect(random() * w, random() * h, 80 + random() * 200, 14 + random() * 30); }
  if (which === 'bayes') {
    say('P(rain | clouds) = ?', 40, 62, RED, 42); say('P(C|R) P(R)', 80, 130, BLUE); line(BLUE, [70, 146], [290, 146]); say('P(C)', 140, 186, BLUE); say('= .9 × .1 / .3 = .3', 310, 158, GREEN, 36);
    say('A sure sign is not a sure thing!', 40, 262, BLACK, 34); ink.strokeStyle = BLACK; ink.lineWidth = 4; ink.strokeRect(50, 300, 380, 160); ink.fillStyle = 'rgba(36,80,138,.35)'; ink.fillRect(50, 300, 38, 144); ink.fillStyle = 'rgba(176,60,48,.3)'; ink.fillRect(88, 300, 342, 37); say('all days', 200, 412);
    say('Bootstrap', 720, 62, RED, 42); ['1. put the sample in a bag', '2. draw n, with replacement', '3. take the mean', '4. again, 1000 times'].forEach((row, i) => say(row, 730, 124 + i * 46));
    line(BLACK, [760, 460], [1140, 460]); ink.strokeStyle = BLUE; ink.beginPath(); for (let i = 0; i <= 40; i++) ink.lineTo(760 + i * 9.5, 460 - 130 * Math.exp(-((i - 20) ** 2) / 70)); ink.stroke(); line(GREEN, [860, 474], [860, 340]); line(GREEN, [1040, 474], [1040, 340]); say('95%', 915, 440, GREEN);
    say('Seat 4 asks:', 1200, 130, BLACK, 30); say('why n − 1 ?', 1200, 180, RED, 38); say('(ask Friday)', 1200, 230, BLACK, 28);
  } else {
    say('Will the bus be late?', 40, 62, RED, 42);
    const node = (label: string, x: number, y: number, color: string): void => { ink.font = `28px ${HAND}`; const l = ink.measureText(label).width + 26; ink.fillStyle = '#f3f4f1'; ink.fillRect(x - l / 2, y - 26, l, 48); ink.strokeStyle = color; ink.lineWidth = 4; ink.strokeRect(x - l / 2, y - 26, l, 48); ink.fillStyle = color; ink.fillText(label, x - l / 2 + 13, y + 8); };
    for (const p of [[190, 260], [510, 260]] as [number, number][]) line(BLACK, [350, 130], p); for (const p of [[100, 400], [280, 400]] as [number, number][]) line(BLACK, [190, 260], p); for (const p of [[430, 400], [610, 400]] as [number, number][]) line(BLACK, [510, 260], p);
    node('after 5 pm?', 350, 130, BLUE); node('rain?', 190, 260, BLUE); node('game day?', 510, 260, BLUE); for (const [i, x] of [100, 280, 430, 610].entries()) node(i % 3 ? 'late' : 'on time', x, 400, i % 3 ? RED : GREEN);
    say('train  0.97', 760, 110, BLUE, 38); say('test   0.71', 760, 164, RED, 38); say('too deep!', 1020, 140, RED, 46); line(BLACK, [780, 440], [780, 220]); line(BLACK, [780, 440], [1200, 440]);
    ink.strokeStyle = BLUE; ink.beginPath(); for (let i = 0; i <= 30; i++) ink.lineTo(790 + i * 13, 420 - 170 * (1 - Math.exp(-i / 8))); ink.stroke(); ink.strokeStyle = RED; ink.beginPath(); for (let i = 0; i <= 30; i++) ink.lineTo(790 + i * 13, 380 - 100 * Math.sin(Math.min(1, i / 11) * 1.57) + Math.max(0, i - 11) * 4); ink.stroke(); say('depth', 1110, 478); say('stop here', 940, 330, GREEN, 28);
  }
});
/** What is on the desk machines: a notebook with a chart. */
export const notebook = (): THREE.MeshStandardMaterial => plain(0x000000, 0.4, { emissive: 0xffffff, emissiveIntensity: 0.75, emissiveMap: canvas(512, 300, (ink, w, h) => {
  const random = seededRandom('notebook'); ink.fillStyle = '#f4f4f0'; ink.fillRect(0, 0, w, h); ink.fillStyle = '#23405e'; ink.fillRect(0, 0, w, 22);
  ['trips = table.read("trips.csv")', 'by_hour = trips.group("hour")', 'by_hour.plot("hour", "count")'].forEach((row, i) => { text(ink, `[${i + 1}]`, 12, 50 + i * 20, `13px ${MONO}`, '#8b949c'); text(ink, row, 50, 50 + i * 20, `13px ${MONO}`, '#25405c'); });
  for (let k = 0; k < 24; k++) { const tall = 20 + 130 * (Math.exp(-((k - 9) ** 2) / 9) + Math.exp(-((k - 17) ** 2) / 7) * 0.9) + random() * 14; ink.fillStyle = k % 24 === 9 ? TINTS[1] : TINTS[0]; ink.fillRect(60 + k * 17, 284 - tall, 13, tall); }
}) });
/** Pictures that hang in more than one room. */
export interface Boards { bayes: THREE.Material; tree: THREE.Material; pages: THREE.Material }
/** Number and use of a room, as on the plates beside the doors. */
export const plate = (number: string, name: string): THREE.MeshStandardMaterial => poster(256, 256, (ink, w, h) => { ink.fillStyle = '#e9e7e0'; ink.fillRect(0, 0, w, h); ink.fillStyle = '#23405e'; ink.fillRect(0, h - 26, w, 26); text(ink, number, 26, 108, `700 82px ${SANS}`, '#24282d'); name.split('\n').forEach((row, i) => text(ink, row, 28, 158 + i * 36, `30px ${SANS}`, '#4a5259')); });
/** Roll-up banner with the name of the institute, in plain letters. */
export const banner = (): THREE.MeshStandardMaterial => poster(340, 800, (ink, w, h) => {
  const sky = ink.createLinearGradient(0, 0, 0, h), random = seededRandom('banner'); sky.addColorStop(0, '#2f5f86'); sky.addColorStop(1, '#1c3049'); ink.fillStyle = sky; ink.fillRect(0, 0, w, h);
  for (let i = 0; i < 130; i++) { const y = 420 + random() * 360; dot(ink, random() * w, y, 1 + random() * 5 * (y - 400) / 380, `rgba(160,205,215,${0.12 + random() * 0.3})`); }
  ink.textAlign = 'center'; ['HALICIOĞLU', 'DATA SCIENCE', 'INSTITUTE'].forEach((row, i) => text(ink, row, w / 2, 130 + i * 46, `600 36px ${SANS}`, '#eef3f4'));
});
