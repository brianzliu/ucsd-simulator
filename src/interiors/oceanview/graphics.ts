/** Painted things for OceanView. The chart and the wall of dates are drawn for the game. */
import * as THREE from 'three';
import { seededRandom } from '../../game/people/wardrobe';
import { canvas, metric, plain, shade } from '../finishes';

export const SERIF = '"Iowan Old Style", "Palatino", Georgia, serif';

/** Cork in squares, darker and lighter by turns. */
export const cork = (color = 0xa88f72): THREE.MeshStandardMaterial => metric(plain(0xffffff, 0.72, { map: canvas(1024, 1024, (ink, w, h) => {
  const random = seededRandom('cork'), n = 4, s = w / n;
  for (let i = 0; i < n * n; i++) { ink.fillStyle = shade(color, 0.93 + random() * 0.13); ink.fillRect((i % n) * s, Math.floor(i / n) * s, s, s); }
  for (let i = 0; i < 16000; i++) { ink.fillStyle = shade(color, 0.7 + random() * 0.55); ink.globalAlpha = 0.45; ink.beginPath(); ink.ellipse(random() * w, random() * h, 1 + random() * 5, 1 + random() * 3, random() * 3, 0, 7); ink.fill(); }
  ink.globalAlpha = 0.5; ink.strokeStyle = shade(color, 0.68); ink.lineWidth = 2; for (let i = 0; i <= n; i++) { ink.strokeRect(i * s, -5, 0, h + 10); ink.strokeRect(-5, i * s, w + 10, 0); }
}, true) }), 2);

/** Depth lines of a canyon in the sea, with soundings. */
export const chart = (w = 2048, h = 1000): THREE.MeshStandardMaterial => plain(0xffffff, 0.9, { map: canvas(w, h, (ink) => {
  ink.fillStyle = '#dcd9c8'; ink.fillRect(0, 0, w, h);
  const shore = (y: number): number => w * 0.74 + Math.sin(y * 0.0052) * 90 + Math.sin(y * 0.017) * 22 + (y > h * 0.62 ? -(y - h * 0.62) * 0.55 : 0);
  // Two arms of the canyon come in from the west.
  const deep = (x: number, y: number): number => { const off = shore(y) - x, one = y - h * 0.36 - Math.sin(x * 0.004) * 60, two = y - h * 0.6 + (x - w * 0.5) * 0.24; return off * 0.36 + 150 * Math.exp(-one * one / 3600) * Math.min(1, off / 240) + 120 * Math.exp(-two * two / 2600) * Math.min(1, off / 300); };
  const cell = 10, grid = 16;
  for (let y = 0; y < h; y += cell) for (let x = 0; x < w; x += cell) {
    const d = deep(x, y);
    if (d < 0) { ink.fillStyle = '#cdb98f'; ink.fillRect(x, y, cell, cell); continue; }
    const k = Math.min(1, d / 620); ink.fillStyle = `rgb(${Math.round(196 - 120 * k)},${Math.round(212 - 96 * k)},${Math.round(205 - 68 * k)})`; ink.fillRect(x, y, cell, cell);
  }
  ink.strokeStyle = 'rgba(38,66,78,0.6)';
  for (let level = 0; level < 640; level += 40) {
    ink.lineWidth = level % 200 ? 1.6 : 3.4; ink.beginPath();
    for (let y = 0; y < h; y += grid) for (let x = 0; x < w; x += grid) {
      const a = deep(x, y) - level, b = deep(x + grid, y) - level, c = deep(x, y + grid) - level, p: number[][] = [];
      if (a * b < 0) p.push([x + grid * a / (a - b), y]); if (a * c < 0) p.push([x, y + grid * a / (a - c)]);
      const d = deep(x + grid, y + grid) - level; if (b * d < 0) p.push([x + grid, y + grid * b / (b - d)]); if (c * d < 0) p.push([x + grid * c / (c - d), y + grid]);
      if (p.length > 1) { ink.moveTo(p[0][0], p[0][1]); ink.lineTo(p[1][0], p[1][1]); }
    }
    ink.stroke();
  }
  const random = seededRandom('soundings');
  ink.fillStyle = 'rgba(30,48,58,0.75)'; ink.font = `500 21px ${SERIF}`;
  for (let i = 0; i < 95; i++) { const x = random() * w, y = random() * h, d = deep(x, y); if (d > 12) ink.fillText(String(Math.round(d / 1.8)), x, y); }
  ink.strokeStyle = 'rgba(30,48,58,0.35)'; ink.lineWidth = 1; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; ink.beginPath(); ink.moveTo(w * 0.16, h * 0.74); ink.lineTo(w * 0.16 + Math.cos(a) * 150, h * 0.74 + Math.sin(a) * 150); ink.stroke(); }
  ink.lineWidth = 4; ink.beginPath(); ink.arc(w * 0.16, h * 0.74, 118, 0, 7); ink.stroke();
  ink.fillStyle = '#22343d'; ink.font = `600 64px ${SERIF}`; ink.fillText('The canyon off La Jolla', 70, 104); ink.font = `italic 400 34px ${SERIF}`; ink.fillText('Depths in fathoms, drawn from memory. Not for navigation.', 72, 156);
  ink.strokeStyle = '#22343d'; ink.lineWidth = 6; ink.strokeRect(18, 18, w - 36, h - 36);
}) });

const DATES = [['1933', 'Thurgood Marshall takes', 'his law degree at Howard', 'University.'], ['1954', 'He argues Brown v. Board', 'of Education, and segregated', 'schools are ruled unlawful.'], ['1967', 'He is sworn in to the', 'Supreme Court of the', 'United States.'], ['1970', 'Third College opens on', 'this campus, shaped by its', 'students.'], ['1993', 'The college takes the name', 'of Thurgood Marshall.', '']] as const;
/** Five dates on a cream wall, between the columns of a courthouse. */
export const dates = (): THREE.MeshStandardMaterial => plain(0xffffff, 0.92, { map: canvas(2048, 512, (ink, w, h) => {
  ink.fillStyle = '#e4dccb'; ink.fillRect(0, 0, w, h);
  for (let i = 0; i <= 5; i++) {
    const x = 14 + i * (w - 28) / 5;
    ink.fillStyle = '#c4c9bb'; ink.fillRect(x - 24, 74, 48, h - 118);
    ink.fillStyle = '#aab3a4'; for (let k = -2; k <= 2; k++) ink.fillRect(x + k * 9 - 1.5, 84, 3, h - 138);
    ink.fillStyle = '#c4c9bb'; ink.fillRect(x - 34, 58, 68, 18); ink.fillRect(x - 34, h - 46, 68, 18);
  }
  ink.fillStyle = '#c4c9bb'; ink.fillRect(0, 30, w, 24); ink.fillRect(0, h - 26, w, 26); ink.fillStyle = '#aab3a4'; ink.fillRect(0, 50, w, 4);
  DATES.forEach(([year, ...lines], i) => {
    const x = 14 + i * (w - 28) / 5 + 48;
    ink.fillStyle = '#8c5b32'; ink.font = `600 104px ${SERIF}`; ink.fillText(year, x, 200);
    ink.fillStyle = '#2f3a3a'; ink.font = `500 26px ${SERIF}`; lines.forEach((line, k) => ink.fillText(line, x, 262 + k * 38, 310));
  });
}) });

/** A menu of a few lines on cream card, framed in brass. */
export const card = (title: string, lines: readonly (readonly [string, string])[]): THREE.MeshStandardMaterial => {
  const map = canvas(640, 420, (ink, w, h) => {
    ink.fillStyle = '#ece5d5'; ink.fillRect(0, 0, w, h); ink.strokeStyle = '#a48657'; ink.lineWidth = 14; ink.strokeRect(0, 0, w, h);
    ink.fillStyle = '#2e3d3d'; ink.font = `600 54px ${SERIF}`; ink.textAlign = 'center'; ink.fillText(title, w / 2, 82);
    lines.forEach(([a, b], i) => { const y = 150 + i * 52; ink.font = `500 33px ${SERIF}`; ink.textAlign = 'left'; ink.fillText(a, 50, y); ink.textAlign = 'right'; ink.fillText(b, w - 50, y); });
  });
  return plain(0xffffff, 0.85, { map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.12 });
};

/** Flames and embers behind the mouth of the oven, which is 0.9 m wide and starts at the middle of its lower edge. */
export function hearth(): THREE.MeshStandardMaterial {
  const map = canvas(256, 256, (ink, w, h) => {
    const random = seededRandom('hearth'), glow = ink.createRadialGradient(w / 2, h, 10, w / 2, h, w * 0.75);
    glow.addColorStop(0, '#c4571c'); glow.addColorStop(0.45, '#5e230c'); glow.addColorStop(1, '#180905'); ink.fillStyle = glow; ink.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      const x = w * (0.12 + random() * 0.76), high = h * (0.16 + random() * 0.34), wide = 7 + random() * 12, lean = (random() - 0.5) * 30;
      ink.globalAlpha = 0.55; ink.fillStyle = ['#e0641e', '#f09a35', '#f7cf7a'][i % 3]; ink.beginPath(); ink.moveTo(x - wide, h); ink.quadraticCurveTo(x - wide, h - high * 0.5, x + lean, h - high); ink.quadraticCurveTo(x + wide, h - high * 0.5, x + wide, h); ink.fill();
    }
    ink.globalAlpha = 1; for (let i = 0; i < 60; i++) { ink.fillStyle = ['#ffc870', '#d9541b', '#3a130a'][i % 3]; ink.fillRect(random() * w, h - random() * 20, 4 + random() * 14, 6); }
  });
  map.repeat.set(1 / 0.9, 1 / 0.65); map.offset.set(0.5, 0);
  return new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 1.6 });
}
