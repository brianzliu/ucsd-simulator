/** Painted things: tiles, cloth, boards and the fronts of the kitchens. All of it is made up for the game. */
import * as THREE from 'three';
import { seededRandom } from '../../game/people/wardrobe';
import { canvas, metric, plain, shade } from '../finishes';

const css = (c: number): string => shade(c, 1);
export const SANS = '"Avenir Next", "Helvetica Neue", Arial, sans-serif';

/** Planed wood with the grain along z and no joints, for table tops. */
export const grain = (color: number): THREE.MeshStandardMaterial => metric(plain(0xffffff, 0.5, { map: canvas(512, 1024, (ink, w, h) => {
  const random = seededRandom(`grain${color}`);
  ink.fillStyle = css(color); ink.fillRect(0, 0, w, h);
  for (let i = 0; i < 190; i++) {
    const x = random() * w, sway = 6 + random() * 12, turn = random() * 6;
    ink.strokeStyle = shade(color, 0.72 + random() * 0.42); ink.globalAlpha = 0.3; ink.lineWidth = 1 + random() * 5; ink.beginPath();
    for (let y = 0; y <= h; y += 32) ink.lineTo(x + Math.sin(y / h * Math.PI * 2 + turn) * sway, y);
    ink.stroke();
  }
}, true) }), 1.1, 2.2);

/** Cement tiles, 20 cm wide, whose corners join into a pattern. */
export const encaustic = (ground: number, figure: number, spot: number, kind: 0 | 1 | 2): THREE.MeshStandardMaterial => metric(plain(0xffffff, 0.5, { map: canvas(512, 512, (ink) => {
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    ink.save(); ink.translate(i * 256 + 128, j * 256 + 128); ink.rotate((i + j * 3) * Math.PI / 2);
    ink.fillStyle = css(ground); ink.fillRect(-128, -128, 256, 256);
    ink.fillStyle = css(figure);
    if (kind === 0) { ink.beginPath(); ink.moveTo(-128, -128); ink.arc(-128, -128, 178, 0, Math.PI / 2); ink.fill(); ink.fillStyle = css(ground); ink.beginPath(); ink.moveTo(-128, -128); ink.arc(-128, -128, 108, 0, Math.PI / 2); ink.fill(); }
    else if (kind === 1) { ink.beginPath(); ink.moveTo(-128, -128); ink.lineTo(128, -128); ink.lineTo(-128, 128); ink.fill(); ink.fillStyle = css(ground); ink.fillRect(-128, -128, 90, 90); }
    else { for (const s of [-1, 1]) { ink.beginPath(); ink.moveTo(s * 128, -128); ink.lineTo(0, 0); ink.lineTo(s * 128, 128); ink.lineTo(s * 128, 40); ink.lineTo(s * 86, 0); ink.lineTo(s * 128, -40); ink.fill(); } }
    ink.fillStyle = css(spot); ink.beginPath(); ink.arc(-128, -128, 46, 0, 7); ink.arc(128, 128, 46, 0, 7); ink.fill();
    ink.restore();
    ink.strokeStyle = 'rgba(60,54,48,0.35)'; ink.lineWidth = 3; ink.strokeRect(i * 256, j * 256, 256, 256);
  }
}, true) }), 0.4);

/** A strip of weaving: bands of steps, combs and lozenges. */
export function weaving(width: number, height: number, colours: readonly number[], key: string): THREE.MeshStandardMaterial {
  return plain(0xffffff, 0.98, { side: THREE.DoubleSide, map: canvas(width, height, (ink, w, h) => {
    const random = seededRandom(key), cell = 8;
    ink.fillStyle = css(colours[0]); ink.fillRect(0, 0, w, h);
    let x = 0;
    while (x < w) {
      const wide = cell * (3 + Math.floor(random() * 9)), a = css(colours[Math.floor(random() * colours.length)]), b = css(colours[Math.floor(random() * colours.length)]), kind = Math.floor(random() * 4), rise = cell * (4 + Math.floor(random() * 5));
      ink.fillStyle = a; ink.fillRect(x, 0, wide, h);
      ink.fillStyle = b;
      if (kind) for (let y = 0; y < h; y += cell) for (let i = 0; i < wide; i += cell) {
        const u = i / wide * 2 - 1, v = (y % (rise * 2)) / rise - 1;
        if (kind === 1 ? Math.abs(u) + Math.abs(v) < 0.8 : kind === 2 ? (i / cell + Math.floor(y / rise)) % 2 === 0 : Math.abs(v) < Math.abs(u)) ink.fillRect(x + i, y, cell, cell);
      }
      x += wide;
    }
    // Threads.
    for (let y = 0; y < h; y += 4) { ink.fillStyle = 'rgba(30,20,16,0.13)'; ink.fillRect(0, y, w, 1.5); }
    for (let i = 0; i < w * h / 160; i++) { ink.fillStyle = random() < 0.5 ? 'rgba(255,245,225,0.09)' : 'rgba(20,14,10,0.09)'; ink.fillRect(random() * w, random() * h, 3, 7); }
  }) });
}

/** The front over a kitchen: its name at the left, what it cooks at the right. */
export function fascia(name: string, dishes: readonly (readonly [string, string])[], style: { back: number; ink: string; font: string; neon?: boolean; menu?: string }): THREE.MeshStandardMaterial {
  const map = canvas(2048, 256, (ink, w, h) => {
    ink.fillStyle = css(style.back); ink.fillRect(0, 0, w, h);
    ink.fillStyle = 'rgba(255,255,255,0.035)'; for (let x = 0; x < w; x += 22) ink.fillRect(x, 0, 11, h);
    ink.textBaseline = 'middle'; ink.fillStyle = style.ink; ink.font = style.font;
    if (style.neon) { ink.shadowColor = style.ink; for (const blur of [46, 22, 9]) { ink.shadowBlur = blur; ink.fillText(name, 70, h * 0.54); } ink.shadowBlur = 0; ink.fillStyle = '#ffe9df'; ink.globalAlpha = 0.55; }
    ink.fillText(name, 70, h * 0.54); ink.globalAlpha = 1;
    dishes.forEach(([dish, price], i) => {
      const x = 900 + Math.floor(i / 3) * 560, y = h * (0.25 + (i % 3) * 0.26);
      ink.font = `600 38px ${SANS}`; ink.fillStyle = style.menu ?? '#efe8da'; ink.fillText(dish, x, y);
      ink.textAlign = 'right'; ink.font = `500 34px ${SANS}`; ink.globalAlpha = 0.75; ink.fillText(price, x + 500, y); ink.globalAlpha = 1; ink.textAlign = 'left';
    });
  });
  return plain(0xffffff, 0.7, { map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: style.neon ? 0.95 : 0.4 });
}

/** Hills, a moon and running shapes in flat colours, for the front of the burrito kitchen. */
export const mural = (): THREE.MeshStandardMaterial => plain(0xffffff, 0.75, { map: canvas(2048, 512, (ink, w, h) => {
  const bands = [0x2f3550, 0x5b3f5e, 0x9a4f4c, 0xc07a43, 0xcfa257], random = seededRandom('wolf');
  bands.forEach((c, i) => { ink.fillStyle = css(c); ink.beginPath(); ink.moveTo(0, h); for (let x = 0; x <= w; x += 16) ink.lineTo(x, h * i * 0.19 - 20 + Math.sin(x * 0.006 + i * 1.9) * 34 + Math.sin(x * 0.0021 * (i + 2)) * 40); ink.lineTo(w, h); ink.fill(); });
  ink.fillStyle = '#e6d3a4'; ink.beginPath(); ink.arc(w * 0.74, h * 0.3, 92, 0, 7); ink.fill();
  ink.fillStyle = css(bands[1]); ink.beginPath(); ink.arc(w * 0.722, h * 0.27, 84, 0, 7); ink.fill();
  // Cactus and agave along the ridge.
  for (let i = 0; i < 17; i++) {
    const x = (i + 0.2 + random() * 0.6) * w / 17, y = h * (0.86 + random() * 0.12), s = 40 + random() * 70;
    ink.strokeStyle = css(i % 3 ? 0x2c4a44 : 0x2f3550); ink.lineCap = 'round';
    if (i % 3) { ink.lineWidth = 9; for (let a = -4; a <= 4; a++) { ink.beginPath(); ink.moveTo(x, y); ink.quadraticCurveTo(x + a * s * 0.13, y - s * 0.7, x + a * s * 0.24, y - s * (1 - Math.abs(a) * 0.12)); ink.stroke(); } }
    else { ink.lineWidth = 26; ink.beginPath(); ink.moveTo(x, y + 30); ink.lineTo(x, y - s * 2.1); ink.moveTo(x, y - s * 0.7); ink.lineTo(x + s * 0.6, y - s * 0.8); ink.lineTo(x + s * 0.6, y - s * 1.5); ink.moveTo(x, y - s * 0.4); ink.lineTo(x - s * 0.55, y - s * 0.5); ink.lineTo(x - s * 0.55, y - s * 1.1); ink.stroke(); }
  }
}) });

/** A sheet of notices for a board, `w` by `h` metres. */
export const notices = (w: number, h: number, titles: readonly string[], ground = 0xa88a62): THREE.MeshStandardMaterial => plain(0xffffff, 0.95, { map: canvas(Math.round(w * 400), Math.round(h * 400), (ink, pw, ph) => {
  const random = seededRandom(titles[0]);
  ink.fillStyle = css(ground); ink.fillRect(0, 0, pw, ph);
  for (let i = 0; i < 5000; i++) { ink.fillStyle = shade(ground, 0.8 + random() * 0.4); ink.fillRect(random() * pw, random() * ph, 3, 3); }
  const across = Math.ceil(titles.length / 2), cw = pw / across, ch = ph / 2;
  titles.forEach((title, i) => {
    const [head, ...lines] = title.split('|'), sw = cw * (0.68 + random() * 0.16), sh = ch * (0.72 + random() * 0.14), paper = [0xf1ecdf, 0xd9b765, 0x8fb0ab, 0xcf8a76, 0xe7e2d6, 0xb7c29a][i % 6];
    ink.save(); ink.translate((i % across + 0.5) * cw, (Math.floor(i / across) + 0.5) * ch); ink.rotate((random() - 0.5) * 0.09);
    ink.fillStyle = 'rgba(0,0,0,0.25)'; ink.fillRect(-sw / 2 + 4, -sh / 2 + 6, sw, sh); ink.fillStyle = css(paper); ink.fillRect(-sw / 2, -sh / 2, sw, sh);
    ink.fillStyle = '#26282c'; ink.textAlign = 'center'; ink.font = `700 ${Math.round(sw * 0.12)}px ${SANS}`; ink.fillText(head, 0, -sh * 0.24, sw * 0.9);
    ink.font = `500 ${Math.round(sw * 0.075)}px ${SANS}`; lines.forEach((line, k) => ink.fillText(line, 0, -sh * 0.04 + k * sw * 0.11, sw * 0.9));
    ink.fillStyle = '#7a2d2a'; ink.beginPath(); ink.arc(0, -sh / 2 + 9, 6, 0, 7); ink.fill();
    ink.restore();
  });
}) });

/** A shade woven from cane. `profile` runs from the rim to the top. */
function basket(profile: readonly (readonly [r: number, y: number])[]): THREE.BufferGeometry { return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 28); }
export const cane = (color = 0xb98f5e): THREE.MeshStandardMaterial => {
  const map = canvas(256, 128, (ink, w, h) => {
    ink.clearRect(0, 0, w, h);
    ink.lineWidth = 7;
    for (let i = -h; i < w + h; i += 32) for (const s of [-1, 1]) { ink.strokeStyle = s > 0 ? '#ffffff' : '#c9bda9'; ink.beginPath(); ink.moveTo(i, s > 0 ? 0 : h); ink.lineTo(i + h, s > 0 ? h : 0); ink.stroke(); }
    ink.fillStyle = '#ffffff'; for (const y of [0, h / 2 - 4, h - 9]) ink.fillRect(0, y, w, 9);
  }, true);
  map.repeat.set(5, 2);
  return plain(color, 0.85, { map, alphaTest: 0.45, side: THREE.DoubleSide, emissive: 0xffb765, emissiveMap: map, emissiveIntensity: 0.28 });
};
export const BASKETS = {
  bell: basket([[0.44, 0], [0.45, 0.03], [0.41, 0.2], [0.28, 0.42], [0.1, 0.55], [0.04, 0.6]]),
  bowl: basket([[0.3, 0], [0.46, 0.12], [0.52, 0.26], [0.42, 0.42], [0.18, 0.5], [0.04, 0.52]]),
  drop: basket([[0.16, 0], [0.27, 0.14], [0.3, 0.34], [0.22, 0.56], [0.08, 0.72], [0.03, 0.76]]),
};
