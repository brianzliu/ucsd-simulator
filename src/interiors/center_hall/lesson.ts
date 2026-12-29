/** The lecture on show: damped oscillations, worked through with real numbers on the slides and the blackboards. */
import * as THREE from 'three';
import { seededRandom } from '../../game/people/wardrobe';
import { canvas, plain } from '../finishes';

type Ink = CanvasRenderingContext2D;
const SANS = '"Helvetica Neue", Arial, sans-serif', SERIF = '"Times New Roman", Georgia, serif', HAND = '"Chalkboard SE", "Bradley Hand", "Comic Sans MS", cursive';
const NAVY = '#142a45', RUST = '#8f2f1c', GREY = '#4a525d';

const write = (ink: Ink, text: string, x: number, y: number, size: number, font = SANS, color = '#20262e', style = ''): void => { ink.font = `${style} ${size}px ${font}`; ink.fillStyle = color; ink.fillText(text, x, y); };

function page(ink: Ink, w: number, h: number, title: string, number: number): void {
  ink.fillStyle = '#eceae2'; ink.fillRect(0, 0, w, h);
  write(ink, title, 56, 92, 54, SANS, NAVY, '700');
  ink.fillStyle = NAVY; ink.fillRect(56, 116, w - 112, 3);
  write(ink, 'Lecture 14   Damped oscillations', 56, h - 30, 22, SANS, GREY);
  ink.textAlign = 'right'; write(ink, String(number), w - 56, h - 30, 22, SANS, GREY); ink.textAlign = 'left';
}

/** x(t) with gamma = 2 and omega = 19.90 per second: the numbers of the worked example. */
const G = 2, W = Math.sqrt(20 * 20 - G * G);
function decay(ink: Ink, x: number, y: number, w: number, h: number, line: string, axis: string, thick: number): void {
  const T = 1.6, px = (t: number): number => x + t / T * w, py = (v: number): number => y + h / 2 - v * h * 0.46;
  const plot = (f: (t: number) => number, color: string, width: number, dash: number[] = []): void => {
    ink.strokeStyle = color; ink.lineWidth = width; ink.setLineDash(dash); ink.beginPath();
    for (let i = 0; i <= 400; i++) { const t = i / 400 * T; if (i) ink.lineTo(px(t), py(f(t))); else ink.moveTo(px(t), py(f(t))); }
    ink.stroke(); ink.setLineDash([]);
  };
  ink.strokeStyle = axis; ink.lineWidth = thick * 0.6; ink.beginPath(); ink.moveTo(x, y); ink.lineTo(x, y + h); ink.moveTo(x, y + h / 2); ink.lineTo(x + w, y + h / 2); ink.stroke();
  plot((t) => Math.exp(-G * t), axis, thick * 0.7, [12, 9]); plot((t) => -Math.exp(-G * t), axis, thick * 0.7, [12, 9]);
  plot((t) => Math.exp(-G * t) * Math.cos(W * t), line, thick);
}

/** Pairs of pictures for the two screens. */
export const slides = (): readonly (readonly [THREE.CanvasTexture, THREE.CanvasTexture])[] => {
  const slide = (number: number, title: string, draw: (ink: Ink, w: number, h: number) => void): THREE.CanvasTexture => canvas(1024, 640, (ink, w, h) => { page(ink, w, h, title, number); draw(ink, w, h); });
  const lines = (ink: Ink, all: readonly string[], y = 190, step = 62, size = 34): void => all.forEach((text, i) => write(ink, text, 56, y + i * step, size + 2, SANS, '#12161c', '500'));
  return [
    [slide(1, 'A spring with friction', (ink) => {
      lines(ink, ['Spring force', 'Drag, for slow motion', 'Newton’s second law'], 200, 92);
      ['F = −k x', 'F = −b v', 'm x″ + b x′ + k x = 0'].forEach((text, i) => write(ink, text, 470, 202 + i * 92, 44, SERIF, RUST, 'italic 700'));
      write(ink, 'Without drag the mass swings for ever at ω₀ = √(k/m).', 56, 500, 32);
      write(ink, 'What does a little drag change?', 56, 548, 32, SANS, NAVY, '700');
    }), slide(2, 'Try x(t) = A e^(λt)', (ink) => {
      ['m λ² + b λ + k = 0', 'λ = −γ ± √(γ² − ω₀²)', 'where γ = b / 2m'].forEach((text, i) => write(ink, text, 90, 215 + i * 84, 46, SERIF, RUST, 'italic 700'));
      lines(ink, ['γ < ω₀   underdamped: it swings and dies away', 'γ = ω₀   critically damped: back fastest without a swing', 'γ > ω₀   overdamped: it creeps back'], 452, 48, 31);
    })],
    [slide(3, 'The underdamped solution', (ink) => {
      write(ink, 'x(t) = A e^(−γt) cos(ωt + φ)', 90, 215, 52, SERIF, RUST, 'italic 700');
      write(ink, 'ω = √(ω₀² − γ²)', 90, 300, 48, SERIF, RUST, 'italic 700');
      lines(ink, ['•  The envelope A e^(−γt) sets how fast it dies away.', '•  Drag makes the swing a little slower: ω < ω₀.', '•  Energy goes as amplitude squared: E ∝ e^(−2γt).'], 400, 56, 32);
    }), slide(4, 'What it looks like', (ink) => {
      decay(ink, 110, 150, 850, 400, RUST, GREY, 5);
      write(ink, 'x', 70, 180, 36, SERIF, NAVY, 'italic'); write(ink, 't', 930, 392, 36, SERIF, NAVY, 'italic');
      write(ink, 'A e^(−γt)', 330, 205, 32, SERIF, GREY, 'italic');
      write(ink, 'm = 0.50 kg    k = 200 N/m    b = 2.0 kg/s', 400, 540, 26, SANS, NAVY);
    })],
    [slide(5, 'How good is an oscillator?', (ink) => {
      write(ink, 'Q = ω₀ / 2γ', 90, 215, 54, SERIF, RUST, 'italic 700');
      lines(ink, ['Q counts swings: large Q, many swings.', 'Our spring                                  5', 'Car on worn shock absorbers      about 1', 'Tuning fork                                about 1 000', 'Quartz in a watch                      about 100 000'], 310, 58, 34);
    }), slide(6, 'Clicker question', (ink) => {
      lines(ink, ['You double the mass and keep k and b.', 'The time the amplitude takes to halve'], 200, 50, 36);
      ['A   halves', 'B   stays the same', 'C   doubles', 'D   grows by √2'].forEach((text, i) => write(ink, text, 110, 330 + i * 62, 40, SANS, NAVY, '700'));
      write(ink, 'Hint: t½ = ln 2 / γ', 610, 520, 32, SERIF, GREY, 'italic');
    })],
  ];
};

export const BOARDS = 6;
/** All six blackboards on one canvas, three across and two down. */
export function blackboards(): THREE.MeshStandardMaterial {
  const W3 = 680, H2 = 340, chalk = '#e9ece4', yellow = '#ead98a', pink = '#e5aaa4';
  const say = (ink: Ink, rows: readonly (string | readonly [string, string])[], size = 31): void => rows.forEach((row, i) => { const [text, color] = typeof row === 'string' ? [row, chalk] : row; write(ink, text, 26, 52 + i * 50, size, HAND, color); });
  const panels: readonly ((ink: Ink) => void)[] = [
    (ink) => say(ink, [['Free, no drag', yellow], 'm x″ = −k x', 'x = A cos(ω₀t + φ)', 'ω₀ = √(k/m)', 'E = ½ k A²   (constant)']),
    (ink) => say(ink, [['Now with drag', yellow], 'm x″ + b x′ + k x = 0', 'try x = A e^(λt)', '⇒ mλ² + bλ + k = 0', 'λ = −γ ± √(γ² − ω₀²),  γ = b/2m']),
    (ink) => { say(ink, [['Three cases', yellow], 'γ < ω₀   swings', 'γ = ω₀   critical', 'γ > ω₀   creeps']); ink.lineWidth = 3; ink.strokeStyle = pink; ink.beginPath(); for (let i = 0; i <= 90; i++) { const t = i / 90; ink.lineTo(400 + t * 240, 190 - Math.exp(-3 * t) * Math.cos(16 * t) * 110); } ink.stroke(); ink.strokeStyle = yellow; ink.beginPath(); for (let i = 0; i <= 90; i++) { const t = i / 90; ink.lineTo(400 + t * 240, 190 - (1 + 7 * t) * Math.exp(-7 * t) * 110); } ink.stroke(); ink.strokeStyle = chalk; ink.beginPath(); ink.moveTo(400, 60); ink.lineTo(400, 310); ink.moveTo(400, 190); ink.lineTo(650, 190); ink.stroke(); },
    (ink) => say(ink, [['Example', yellow], 'm = 0.50 kg   k = 200 N/m', 'b = 2.0 kg/s', 'ω₀ = √(200/0.50) = 20 rad/s', 'γ = 2.0/(2·0.50) = 2.0 s⁻¹']),
    (ink) => { say(ink, ['ω = √(20² − 2²) = √396', '   = 19.9 rad/s', 'T = 2π/ω = 0.316 s', 'e^(−γT) = 0.53 per swing', ['only 0.5% slower!', pink]]); decay(ink, 450, 150, 210, 170, pink, chalk, 3); },
    (ink) => say(ink, [['Half the amplitude', yellow], 'e^(−γt) = ½', 't½ = ln 2/γ = 0.35 s', 'Q = ω₀/2γ = 5', ['Read 14.5, set 6 due Friday', pink]]),
  ];
  return plain(0xffffff, 0.92, { map: canvas(W3 * 3, H2 * 2, (ink, w, h) => {
    const random = seededRandom('chalk');
    ink.fillStyle = '#26332f'; ink.fillRect(0, 0, w, h);
    // Wiped chalk from the hour before.
    for (let i = 0; i < 260; i++) { ink.fillStyle = `rgba(210,220,212,${0.01 + random() * 0.03})`; ink.fillRect(random() * w, random() * h, 60 + random() * 260, 10 + random() * 40); }
    panels.forEach((draw, i) => { ink.save(); ink.translate((i % 3) * W3, Math.floor(i / 3) * H2); ink.beginPath(); ink.rect(0, 0, W3, H2); ink.clip(); draw(ink); ink.restore(); });
  }) });
}
/** One of the six boards as a flat shape with its share of the canvas. */
export function boardShape(i: number, w: number, h: number): THREE.BufferGeometry {
  const shape = new THREE.PlaneGeometry(w, h), uv = shape.getAttribute('uv');
  for (let k = 0; k < uv.count; k++) uv.setXY(k, (i % 3 + uv.getX(k)) / 3, 1 - (Math.floor(i / 3) + 1 - uv.getY(k)) / 2);
  return shape;
}

const SHEETS = ['#f3efe2', '#dfe9ee', '#f2dcc9', '#e2ead7', '#f5f3ee', '#ead7df'];
/** Cork boards with leaflets, all of them on one canvas of `rows`. */
export function noticeBoards(rows: readonly (readonly string[])[]): THREE.MeshStandardMaterial {
  return plain(0xffffff, 0.95, { map: canvas(1024, 384 * rows.length, (ink, w) => {
    const random = seededRandom('notices');
    rows.forEach((texts, r) => {
      const top = r * 384;
      ink.fillStyle = '#a9855c'; ink.fillRect(0, top, w, 384);
      for (let i = 0; i < 3000; i++) { ink.fillStyle = random() < 0.5 ? 'rgba(80,52,28,.25)' : 'rgba(230,200,150,.22)'; ink.fillRect(random() * w, top + random() * 384, 3, 3); }
      const step = (w - 30) / texts.length;
      texts.forEach((text, i) => {
        const pw = step - 26 - random() * 24, ph = Math.min(330, pw * (1.15 + random() * 0.25)), x = 28 + i * step + random() * 10, y = top + 20 + random() * (344 - ph);
        ink.save(); ink.translate(x + pw / 2, y + ph / 2); ink.rotate((random() - 0.5) * 0.07); ink.translate(-pw / 2, -ph / 2);
        ink.shadowColor = 'rgba(0,0,0,.35)'; ink.shadowBlur = 7; ink.shadowOffsetY = 3;
        ink.fillStyle = SHEETS[Math.floor(random() * SHEETS.length)]; ink.fillRect(0, 0, pw, ph); ink.shadowColor = 'transparent';
        const [head, ...rest] = text.split('|'), size = Math.min(30, pw / 6.4);
        ink.fillStyle = ['#7c2f35', '#24405f', '#33584a', '#4a3a56'][Math.floor(random() * 4)]; ink.fillRect(0, 0, pw, size * 1.9);
        write(ink, head, 9, size * 1.32, size, SANS, '#ffffff', '700');
        rest.forEach((line, k) => write(ink, line, 9, size * (3.1 + k * 1.35), size * 0.82, SANS, '#2b2f35'));
        for (let k = 0; size * (3.6 + rest.length * 1.35 + k * 0.7) < ph - 12 && k < 7; k++) { ink.fillStyle = 'rgba(60,66,74,.35)'; ink.fillRect(9, size * (3.4 + rest.length * 1.35 + k * 0.7), pw * (0.5 + random() * 0.4), 3); }
        ink.fillStyle = '#c4473a'; ink.beginPath(); ink.arc(pw / 2, 7, 6, 0, 7); ink.fill();
        ink.restore();
      });
    });
  }) });
}
export function noticeShape(row: number, rows: number, w: number, h: number): THREE.BufferGeometry {
  const shape = new THREE.PlaneGeometry(w, h), uv = shape.getAttribute('uv');
  for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (row + 1 - uv.getY(k)) / rows);
  return shape;
}
