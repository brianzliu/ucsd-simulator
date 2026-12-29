/** Everything lettered or painted: the mural, screens, menus and notices. Plain type and invented pictures. */
import * as THREE from 'three';
import { seededRandom } from '../../game/people/wardrobe';
import { poster } from '../finishes';
import type { Run } from './kit';

const FACE = '"Helvetica Neue", Arial, sans-serif';
type Ink = CanvasRenderingContext2D;
const write = (ink: Ink, text: string, x: number, y: number, size: number, color: string, weight = 700, align: CanvasTextAlign = 'left'): void => { ink.font = `${weight} ${size}px ${FACE}`; ink.fillStyle = color; ink.textAlign = align; ink.textBaseline = 'middle'; ink.fillText(text, x, y); };

/** Doodles in marker on white: sun, clouds, waves, bolts, trees and squiggles, with washes of colour along the bottom. */
export const mural = (): THREE.MeshStandardMaterial => poster(2048, 1300, (ink, w, h) => {
  const random = seededRandom('price center mural'), wash = ['#e8733a', '#d9508a', '#e6a92f', '#3f9fc0', '#8a5fb0', '#4fa070'], pen = '#23262d';
  ink.fillStyle = '#e9e7df'; ink.fillRect(0, 0, w, h);
  for (let i = 0; i < 44; i++) {
    const x = random() * w, y = h - (random() ** 1.7) * h * 0.6, r = 70 + random() * 190, cloud = ink.createRadialGradient(x, y, 0, x, y, r);
    cloud.addColorStop(0, wash[i % 6]); cloud.addColorStop(1, `${wash[i % 6]}00`); ink.globalAlpha = 0.5; ink.fillStyle = cloud; ink.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ink.globalAlpha = 1; ink.lineJoin = ink.lineCap = 'round'; ink.strokeStyle = pen;
  const line = (points: readonly (readonly [number, number])[], fill?: string, width = 7): void => { ink.beginPath(); points.forEach(([x, y], i) => (i ? ink.lineTo(x, y) : ink.moveTo(x, y))); if (fill) { ink.closePath(); ink.fillStyle = fill; ink.fill(); } ink.lineWidth = width; ink.stroke(); };
  const disc = (x: number, y: number, r: number, fill?: string): void => { ink.beginPath(); ink.arc(x, y, r, 0, 7); if (fill) { ink.fillStyle = fill; ink.fill(); } ink.lineWidth = 7; ink.stroke(); };
  // Sun over a wave.
  disc(520, 430, 105, '#f0b93a');
  for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; line([[520 + Math.cos(a) * 135, 430 + Math.sin(a) * 135], [520 + Math.cos(a) * (180 + i % 2 * 24), 430 + Math.sin(a) * (180 + i % 2 * 24)]], undefined, 11); }
  for (let k = 0; k < 4; k++) { ink.beginPath(); for (let x = 60; x <= 1050; x += 12) { const y = 770 + k * 38 + Math.sin(x / 74 + k * 0.6) * 34; if (x === 60) ink.moveTo(x, y); else ink.lineTo(x, y); } ink.lineWidth = 9; ink.strokeStyle = ['#2f7fa8', pen, '#3f9fc0', pen][k]; ink.stroke(); }
  ink.strokeStyle = pen;
  const cloud = (x: number, y: number, s: number): void => { ink.beginPath(); ink.arc(x, y, s, 2.6, 5.2); ink.arc(x + s * 1.1, y - s * 0.4, s * 0.95, 3.5, 5.9); ink.arc(x + s * 2.1, y + s * 0.1, s * 0.75, 4.2, 7.2); ink.closePath(); ink.fillStyle = '#f7f5ee'; ink.fill(); ink.lineWidth = 7; ink.stroke(); };
  cloud(760, 330, 80); cloud(1290, 230, 100); cloud(150, 250, 60);
  // Trees, a bowl of noodles, a cup, books and a skateboard.
  for (const [x, y, s] of [[1210, 860, 1], [1370, 900, 0.8], [1930, 830, 1.1]] as const) { line([[x, y + 190 * s], [x + 8, y]], undefined, 14 * s); for (let i = 0; i < 6; i++) disc(x + Math.cos(i) * 60 * s, y - 40 * s + Math.sin(i * 1.7) * 55 * s, 44 * s, i % 2 ? '#5fa877' : '#8dbb63'); }
  line([[1530, 560], [1840, 560], [1780, 690], [1590, 690]], '#d9583f'); for (let i = 0; i < 7; i++) { ink.beginPath(); ink.arc(1575 + i * 38, 556, 24, 3.14, 6.28); ink.lineWidth = 8; ink.stroke(); } line([[1650, 540], [1840, 380]], undefined, 9); line([[1690, 540], [1880, 400]], undefined, 9);
  line([[1520, 1010], [1650, 1010], [1632, 1200], [1540, 1200]], '#f3efe4'); line([[1510, 1010], [1660, 1010], [1650, 975], [1522, 975]], '#8a5fb0');
  for (let i = 0; i < 4; i++) line([[820 + i * 8, 1130 - i * 42], [1060 - i * 12, 1130 - i * 42], [1060 - i * 12, 1092 - i * 42], [820 + i * 8, 1092 - i * 42]], wash[i]);
  line([[180, 1090], [230, 1120], [560, 1120], [610, 1090]], '#e6a92f', 12); disc(290, 1150, 24, '#f7f5ee'); disc(500, 1150, 24, '#f7f5ee');
  for (let i = 0; i < 46; i++) {
    const x = random() * w, y = random() * h, s = 14 + random() * 24, c = wash[Math.floor(random() * 6)], kind = i % 5;
    if (kind === 0) line([[x, y - s * 2], [x + s, y - s * 2], [x + s * 0.4, y - s * 0.3], [x + s * 1.3, y - s * 0.3], [x - s * 0.4, y + s * 2], [x + s * 0.1, y + s * 0.2], [x - s * 0.7, y + s * 0.2]], c, 5);
    else if (kind === 1) line(Array.from({ length: 9 }, (_, k) => [x + Math.cos(k * 0.785) * s * (k % 2 ? 0.35 : 1.2), y + Math.sin(k * 0.785) * s * (k % 2 ? 0.35 : 1.2)] as const), c, 5);
    else if (kind === 2) { ink.beginPath(); for (let k = 0; k < 30; k++) { const a = k * 0.5; ink.lineTo(x + Math.cos(a) * k * s / 24, y + Math.sin(a) * k * s / 24); } ink.lineWidth = 6; ink.stroke(); }
    else if (kind === 3) { ink.beginPath(); for (let k = 0; k < 6; k++) ink.lineTo(x + k * s, y + (k % 2 ? s * 0.6 : -s * 0.6)); ink.lineWidth = 9; ink.strokeStyle = c; ink.stroke(); ink.strokeStyle = pen; }
    else disc(x, y, s * 0.5, c);
  }
});

/** Large screen by the tables: what is on today. */
export const screen = (): THREE.MeshStandardMaterial => poster(1024, 620, (ink, w, h) => {
  const sky = ink.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#12386b'); sky.addColorStop(0.62, '#2f7fa8'); sky.addColorStop(1, '#0e2a44'); ink.fillStyle = sky; ink.fillRect(0, 0, w, h);
  for (let k = 0; k < 7; k++) { ink.beginPath(); ink.moveTo(0, h); for (let x = 0; x <= w; x += 16) ink.lineTo(x, 400 + k * 34 + Math.sin(x / (90 + k * 9) + k * 1.9) * 26); ink.lineTo(w, h); ink.fillStyle = `rgba(${20 + k * 8},${96 - k * 9},${142 - k * 12},0.6)`; ink.fill(); }
  write(ink, 'TODAY AT PRICE CENTER', 60, 86, 52, '#f6f3ea', 800); ink.fillStyle = '#f0b93a'; ink.fillRect(60, 126, 150, 9);
  [['12:00', 'Lunch on the plaza, live music'], ['14:00', 'Club fair, Library Walk'], ['17:30', 'Free film, Price Center Theater'], ['20:00', 'Trivia night, The Loft']].forEach(([time, what], i) => { write(ink, time, 60, 200 + i * 62, 38, '#f0c767', 700); write(ink, what, 200, 200 + i * 62, 38, '#f6f3ea', 500); });
}, 0.85);

export interface Menu { ground: string; ink: string; accent: string; panels: readonly { title: string; dish: string; items: readonly (readonly [name: string, price: string])[] }[] }
/** Lit menu boards side by side, each with a dish painted at the top. `wide` is how wide one is for its height. */
export const menuBoard = ({ ground, ink: color, accent, panels }: Menu, wide = 2.5): THREE.MeshStandardMaterial => poster(Math.round(panels.length * 232 * wide), 232, (ink) => {
  const random = seededRandom(panels[0].title), W = 232 * wide, dishAt = W - 74;
  panels.forEach(({ title, dish, items }, p) => {
    const x = p * W;
    ink.fillStyle = ground; ink.fillRect(x, 0, W - 6, 232);
    ink.fillStyle = accent; ink.fillRect(x, 0, W - 6, 44); write(ink, title, x + 14, 24, 26, '#ffffff', 800);
    // A round dish with bits of food in it.
    ink.fillStyle = '#efece2'; ink.beginPath(); ink.ellipse(x + dishAt, 99, 47, 44, 0, 0, 7); ink.fill();
    ink.fillStyle = dish; ink.beginPath(); ink.ellipse(x + dishAt, 99, 36, 33, 0, 0, 7); ink.fill();
    for (let i = 0; i < 34; i++) { ink.fillStyle = ['#5c8a3c', '#c9532f', '#e7c76a', '#8a4a26', dish][i % 5]; const a = random() * 7, r = random() * 28; ink.fillRect(x + dishAt - 4 + Math.cos(a) * r, 95 + Math.sin(a) * r, 9, 6); }
    items.forEach(([name, price], i) => { write(ink, name, x + 14, 68 + i * 32, 22, color, 600); write(ink, price, x + W - (i < 3 ? 150 : 22), 68 + i * 32, 22, color, 700, 'right'); });
  });
}, 0.95);

/** Touch screen on the counter of the taco stall. */
export const kiosk = (): THREE.MeshStandardMaterial => poster(240, 350, (ink, w, h) => {
  ink.fillStyle = '#2a1e36'; ink.fillRect(0, 0, w, h); ink.fillStyle = '#8a4fb0'; ink.fillRect(0, 0, w, 56); write(ink, 'ORDER HERE', w / 2, 30, 26, '#ffffff', 800, 'center');
  ['#d9a24a', '#c48a4e', '#8bab4e', '#c9532f'].forEach((color, i) => {
    const x = 14 + (i % 2) * 110, y = 70 + Math.floor(i / 2) * 112;
    ink.fillStyle = '#43315a'; ink.fillRect(x, y, 102, 102); ink.fillStyle = color; ink.beginPath(); ink.arc(x + 51, y + 40, 28, 0, 7); ink.fill(); write(ink, ['Tacos', 'Burritos', 'Bowls', 'Sauce'][i], x + 51, y + 86, 18, '#f3ecf7', 600, 'center');
  });
  ink.fillStyle = '#d9a24a'; ink.fillRect(14, 300, w - 28, 36); write(ink, 'PAY', w / 2, 319, 22, '#2a1e36', 800, 'center');
}, 0.95);

/** Cork board with flyers. */
export function notices(run: Run, u: number, y: number): void {
  run.box(run.hall.m.brown, u - 0.95, u + 0.95, y - 0.55, y + 0.55, 0, 0.03);
  run.board(poster(760, 440, (ink, w, h) => {
    const random = seededRandom('flyers'), what = ['SURF CLUB', 'ROOMMATE?', 'LOST CAT', 'JAZZ NIGHT', 'TUTORING', 'HACK DAY', 'CO-OP', 'CHOIR', 'BIKE SALE', 'STUDY BUDDY'];
    ink.fillStyle = '#a07a4e'; ink.fillRect(0, 0, w, h);
    what.forEach((title, i) => {
      const x = 80 + (i % 5) * 148 + random() * 18, y0 = 112 + Math.floor(i / 5) * 208 + random() * 20;
      ink.save(); ink.translate(x, y0); ink.rotate((random() - 0.5) * 0.14);
      ink.fillStyle = ['#f3efe2', '#f0c767', '#8fc0d0', '#e79a86', '#b9d29a'][Math.floor(random() * 5)]; ink.fillRect(-60, -82, 120, 164);
      write(ink, title, 0, -56, 17, '#23262d', 800, 'center'); ink.fillStyle = ['#2f7fa8', '#c9532f', '#4f8a5a', '#6d5a9a'][i % 4]; ink.fillRect(-46, -36, 92, 58);
      ink.fillStyle = '#5a5d63'; for (let k = 0; k < 4; k++) ink.fillRect(-46, 34 + k * 11, 60 + random() * 32, 4);
      ink.fillStyle = '#b8332b'; ink.beginPath(); ink.arc(0, -76, 5, 0, 7); ink.fill(); ink.restore();
    });
  }), u, y, 0.035, 1.8, 1.04);
}
