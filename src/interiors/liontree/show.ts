/** What the big screen shows: the score while they play, and moving pictures for baskets, fouls, breaks and the end of the game. */
import * as THREE from 'three';
import type { Match } from '../../world/campusLife/match';
import { NUMBERS } from '../../world/campusLife/kits';
import { markRedrawn } from '../../engine/canvasRelease';
import { CARDINAL, FONT, GOLD, NAVY, picture, trident } from './graphics';

const W = 1216, H = 368, WHITE = '#f7f7f2', SKY = '#4f86bd', DEEP = '#0b1830', USC = '#ffc72c';
type C = CanvasRenderingContext2D;
export const clockText = (s: number): string => s < 60 ? s.toFixed(1) : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const breakText = (s: number): string => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`;
const ease = (k: number): number => 1 - (1 - Math.min(1, Math.max(0, k))) ** 3;
/** Overshoots a little before it settles. */
const spring = (k: number): number => { const t = Math.min(1, Math.max(0, k)); return 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2; };
const noise = (n: number): number => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

const NAMES = ['UC SAN DIEGO', 'USC'], INK = [WHITE, WHITE], GROUND = ['#17325c', CARDINAL], ACCENT = [GOLD, USC];
const TIPS = ['A team has 30 seconds to take a shot', 'From behind the arc a basket counts three', 'Inside the arc a basket counts two', 'Each free throw counts one', 'Seven team fouls in a half put the other side on the line', 'Two halves of 20 minutes, and 5 more if it ends level', 'Get your own rebound and you have 20 seconds to shoot'];

export type ClipName = 'three' | 'dunk' | 'steal' | 'foul' | 'violation' | 'defense' | 'horn' | 'tip';
const LENGTH: Record<ClipName, number> = { three: 3.4, dunk: 3.4, steal: 2.2, foul: 2.4, violation: 2.4, defense: 5, horn: 2.4, tip: 2.6 };

/** What the picture needs to know about the moment besides the match. */
export interface Moment { attacking: number; atLine: number }

export class BoardShow {
  readonly texture: THREE.CanvasTexture;
  private readonly c: C;
  private clip: { name: ClipName; team: number; text: string; t: number } | null = null;
  private time = 0;
  private due = 0;
  /** Seconds since each score changed, so that the number can jump. */
  private readonly pop = [9, 9];
  private readonly shown = [0, 0];
  private stage = '';
  private entered = 0;

  constructor(private readonly match: Match) {
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    this.c = canvas.getContext('2d')!;
    this.texture = picture(canvas);
    markRedrawn(this.texture);
    this.texture.generateMipmaps = false; this.texture.minFilter = THREE.LinearFilter;
  }

  play(name: ClipName, team = 0, text = ''): void { this.clip = { name, team, text, t: 0 }; }

  update(dt: number, now: Moment): void {
    const { match, clip } = this;
    this.time += dt;
    if (match.stage !== this.stage) { this.stage = match.stage; this.entered = 0; if (match.stage !== 'play' && clip?.name !== 'horn') this.clip = null; }
    this.entered += dt;
    for (const t of [0, 1]) { this.pop[t] += dt; if (match.score[t] !== this.shown[t]) { this.pop[t] = 0; this.shown[t] = match.score[t]; } }
    if (clip && (clip.t += dt) > LENGTH[clip.name]) this.clip = null;
    // Thirty pictures a second are plenty for a screen across the hall.
    if ((this.due += dt) < 1 / 31) return;
    this.due = 0;
    const { c } = this;
    c.save();
    if (this.clip) this.cut(this.clip); else if (match.stage !== 'play') this.pause(); else if (now.atLine >= 0) this.line(now.atLine); else this.score(now);
    c.restore();
    if (this.clip && this.clip.t < 0.12) { c.fillStyle = `rgba(255,255,255,${0.9 - this.clip.t * 7})`; c.fillRect(0, 0, W, H); }
    this.texture.needsUpdate = true;
  }

  // ---- Brushes ----
  private text(t: string, x: number, y: number, size: number, colour: string, { align = 'center', fit = 0, italic = false, edge = '' }: { align?: CanvasTextAlign; fit?: number; italic?: boolean; edge?: string } = {}): void {
    const { c } = this;
    c.font = `${italic ? 'italic ' : ''}800 ${size}px ${FONT}`; c.textAlign = align; c.textBaseline = 'middle';
    const wide = fit ? Math.min(1, fit / c.measureText(t).width) : 1;
    c.save(); c.translate(x, y); c.scale(wide, 1);
    if (edge) { c.lineWidth = size * 0.12; c.lineJoin = 'round'; c.strokeStyle = edge; c.strokeText(t, 0, 0); }
    c.fillStyle = colour; c.fillText(t, 0, 0); c.restore();
  }
  /** Letters that drop in one after another. */
  private letters(t: string, x: number, y: number, size: number, colour: string, at: number, wave = 0): void {
    const { c } = this;
    c.font = `italic 800 ${size}px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle';
    const total = c.measureText(t).width, k = Math.min(1, W * 0.94 / total);
    let left = x - total * k / 2;
    [...t].forEach((letter, i) => {
      const s = spring((at - i * 0.045) / 0.4), up = wave * Math.sin(this.time * 5 - i * 0.55), w = c.measureText(letter).width * k;
      if (at > i * 0.045) { c.save(); c.translate(left + w / 2, y - (1 - s) * 160 + up); c.scale(k, 1); c.textAlign = 'center'; c.lineWidth = size * 0.1; c.lineJoin = 'round'; c.strokeStyle = DEEP; c.strokeText(letter, 0, 0); c.fillStyle = colour; c.fillText(letter, 0, 0); c.restore(); c.textAlign = 'left'; }
      left += w;
    });
  }
  private waves(ground: string, crest: string, speed = 1): void {
    const { c, time } = this;
    c.fillStyle = ground; c.fillRect(0, 0, W, H);
    for (let j = 0; j < 4; j++) {
      c.globalAlpha = 0.18 + j * 0.09; c.fillStyle = crest; c.beginPath(); c.moveTo(0, H);
      for (let x = 0; x <= W; x += 32) c.lineTo(x, H * (0.5 + j * 0.13) + Math.sin(x * 0.007 * (1 + j * 0.2) + time * speed * (0.8 + j * 0.35) * (j % 2 ? -1 : 1)) * (34 - j * 4));
      c.lineTo(W, H); c.fill();
    }
    c.globalAlpha = 1;
  }
  private stripes(a: string, b: string, speed: number): void {
    const { c, time } = this, step = 96, shift = (time * speed) % (step * 2);
    c.fillStyle = a; c.fillRect(0, 0, W, H); c.fillStyle = b;
    for (let x = -H - step * 2 + shift; x < W + H; x += step * 2) { c.beginPath(); c.moveTo(x, H); c.lineTo(x + H * 0.7, 0); c.lineTo(x + H * 0.7 + step, 0); c.lineTo(x + step, H); c.fill(); }
  }
  private rays(a: string, b: string, x = W / 2, y = H / 2): void {
    const { c, time } = this;
    c.fillStyle = a; c.fillRect(0, 0, W, H); c.fillStyle = b;
    for (let i = 0; i < 14; i++) { const t = i / 14 * Math.PI * 2 + time * 0.35; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(t) * 1000, y + Math.sin(t) * 1000); c.lineTo(x + Math.cos(t + 0.22) * 1000, y + Math.sin(t + 0.22) * 1000); c.fill(); }
  }
  private ball(x: number, y: number, r: number, turn: number): void {
    const { c } = this;
    c.save(); c.translate(x, y); c.rotate(turn);
    c.fillStyle = '#d96f2e'; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
    c.strokeStyle = '#2a1a12'; c.lineWidth = r * 0.07; c.stroke(); c.beginPath(); c.moveTo(-r, 0); c.lineTo(r, 0); c.moveTo(0, -r); c.lineTo(0, r); c.stroke();
    for (const s of [-1, 1]) { c.beginPath(); c.arc(s * r * 1.25, 0, r * 0.85, s > 0 ? Math.PI * 0.72 : -Math.PI * 0.28, s > 0 ? Math.PI * 1.28 : Math.PI * 0.28); c.stroke(); }
    c.restore();
  }
  private hoop(x: number, y: number, r: number, sway = 0): void {
    const { c } = this;
    c.strokeStyle = 'rgba(247,247,242,0.85)'; c.lineWidth = 4;
    for (let i = 0; i <= 6; i++) { const a = -1 + i / 3; c.beginPath(); c.moveTo(x + a * r, y); c.lineTo(x + (a * 0.55 + (i % 2 ? 0.12 : -0.12)) * r + sway, y + r * 1.1); c.stroke(); }
    c.strokeStyle = '#ff6a2b'; c.lineWidth = 10; c.beginPath(); c.ellipse(x, y, r, r * 0.22, 0, 0, 7); c.stroke();
  }
  private confetti(t: number, colours: string[]): void {
    const { c } = this;
    for (let i = 0; i < 130; i++) {
      const x = noise(i) * W + Math.sin(t * 2 + i) * 22, y = ((noise(i + 500) * 1.4 + t * (0.32 + noise(i + 900) * 0.3)) % 1.3 - 0.15) * H, s = 7 + noise(i + 77) * 10;
      c.save(); c.translate(x, y); c.rotate(t * 3 + i); c.scale(1, Math.cos(t * 6 + i * 2)); c.fillStyle = colours[i % colours.length]; c.fillRect(-s / 2, -s / 4, s, s / 2); c.restore();
    }
  }
  /** The Triton sign: three fingers up, the thumb over the ring finger. */
  private sign(x: number, y: number, size: number): void {
    const { c } = this;
    c.save(); c.translate(x, y); c.scale(size / 100, size / 100); c.lineCap = 'round'; c.lineJoin = 'round';
    const draw = (width: number, colour: string): void => {
      c.strokeStyle = c.fillStyle = colour;
      const finger = (x0: number, y0: number, x1: number, y1: number, w: number): void => { c.lineWidth = w + width; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };
      finger(-18, 4, -26, -44, 15); finger(-2, 0, -3, -54, 15); finger(29, 10, 40, -28, 13); finger(0, 48, 2, 26, 38); finger(4, 14, 8, 14, 46);
    };
    draw(9, DEEP); draw(0, GOLD);
    for (const [w, colour] of [[21, DEEP], [14, '#ffe27a']] as const) { c.strokeStyle = colour; c.lineWidth = w; c.beginPath(); c.moveTo(14, -2); c.lineTo(12, 17); c.stroke(); c.beginPath(); c.moveTo(-24, 28); c.quadraticCurveTo(-10, 26, 7, 20); c.stroke(); }
    c.restore();
  }
  private pips(x: number, y: number, n: number, of: number, colour: string): void {
    const { c } = this;
    for (let i = 0; i < of; i++) { c.fillStyle = i < n ? colour : 'rgba(255,255,255,0.18)'; c.fillRect(x + (i - (of - 1) / 2) * 24 - 9, y - 4, 18, 8); }
  }

  // ---- While they play ----
  private score({ attacking }: Moment): void {
    const { c, match, time } = this, low = match.clock < 60;
    c.fillStyle = '#0d1c36'; c.fillRect(0, 0, W, H);
    for (const t of [0, 1]) {
      const x0 = t ? 816 : 0, x = x0 + 200, k = Math.max(0, 1 - this.pop[t] / 0.7);
      c.save(); c.beginPath(); c.rect(x0, 0, 400, H); c.clip();
      c.fillStyle = GROUND[t]; c.fillRect(x0, 0, 400, H);
      // A slow swell behind the figures, and a flash when they change.
      c.globalAlpha = 0.16; c.fillStyle = t ? '#d23a48' : SKY; c.beginPath(); c.moveTo(x0, H);
      for (let i = 0; i <= 400; i += 25) c.lineTo(x0 + i, 262 + Math.sin(i * 0.015 + time * 1.1 + t) * 26); c.lineTo(x0 + 400, H); c.fill();
      c.globalAlpha = k * 0.8; c.fillStyle = ACCENT[t]; c.fillRect(x0, 0, 400, H); c.globalAlpha = 1;
      c.fillStyle = ACCENT[t]; c.fillRect(x0, 0, 400, 8);
      this.text(NAMES[t], x, 46, 54, INK[t], { fit: 330 });
      c.save(); c.translate(x, 172); c.scale(1 + k * 0.22, 1 + k * 0.22); this.text(String(match.score[t]), 0, 0, 204, k > 0.5 ? DEEP : WHITE); c.restore();
      if (attacking === t) { const s = 9 * Math.sin(time * 4); c.fillStyle = ACCENT[t]; c.beginPath(); const px = t ? x0 + 26 + s : x0 + 374 - s, d = t ? -1 : 1; c.moveTo(px + d * 14, 172); c.lineTo(px - d * 14, 154); c.lineTo(px - d * 14, 190); c.fill(); }
      const against = match.fouls[1 - t] >= 7;
      this.text(`FOULS ${match.fouls[t]}`, x - 96, 306, 34, '#d5e0ee'); this.text('TIMEOUTS', x + 88, 294, 24, '#d5e0ee'); this.pips(x + 88, 320, match.timeouts[t], 4, ACCENT[t]);
      if (against) this.text('BONUS', x, 346, 26, ACCENT[t]);
      c.restore();
    }
    this.text(match.half === 1 ? '1ST HALF' : match.half === 2 ? '2ND HALF' : 'OVERTIME', 608, 34, 36, GOLD);
    this.text(clockText(match.clock), 608, 112, 132, low && Math.sin(time * 8) > 0.2 ? '#ff6a5a' : WHITE, { fit: 370 });
    this.text('TIME LEFT', 608, 186, 24, '#9fb6d6');
    const left = match.shotOff ? null : Math.max(0, Math.ceil(match.shot)), hot = left !== null && left <= 5;
    c.fillStyle = hot ? '#c9271b' : '#16294a'; c.fillRect(508, 212, 200, 100);
    this.text(left === null ? '--' : String(left), 608, 266, 96, hot ? WHITE : '#ffb13d');
    this.text('SHOT CLOCK', 608, 338, 24, '#9fb6d6');
  }

  /** Free throws. The house raises its hands for its own, and its voice for the others. */
  private line(team: number): void {
    const { c, match, time } = this, beat = 1 + 0.05 * Math.sin(time * 5), left = `${NAMES[0]} ${match.score[0]}`, right = `${NAMES[1]} ${match.score[1]}`;
    if (team === 0) {
      this.waves(NAVY, SKY, 1.6);
      for (const x of [170, W - 170]) this.sign(x, 178, 190 * beat);
      this.letters('TRIDENTS UP!', W / 2, 128, 120, GOLD, 9, 7);
      this.text('FREE THROW FOR THE TRITONS', W / 2, 226, 44, WHITE, { fit: 600 });
    } else {
      this.stripes(DEEP, '#13274a', 260);
      this.letters('MAKE NOISE!', W / 2, 108, 124, WHITE, 9, 5);
      for (let i = 0; i < 34; i++) { const h = 24 + 74 * Math.abs(Math.sin(time * 9 + i * 0.7) * Math.sin(time * 3.1 + i * 0.23)); c.fillStyle = h > 78 ? '#ff5a4a' : h > 54 ? GOLD : SKY; c.fillRect(130 + i * 28.4, 288 - h, 20, h); }
    }
    this.strip(left, right);
  }
  private strip(left: string, right: string): void {
    const { c, match } = this;
    c.fillStyle = 'rgba(11,24,48,0.92)'; c.fillRect(0, 304, W, 64);
    this.text(left, 40, 338, 40, GOLD, { align: 'left' }); this.text(right, W - 40, 338, 40, USC, { align: 'right' }); this.text(clockText(match.clock), W / 2, 338, 44, WHITE);
  }

  // ---- Cut-ins ----
  private cut({ name, team, text, t }: NonNullable<BoardShow['clip']>): void {
    const { c, time } = this, [a, b] = team ? [CARDINAL, '#5f0f18'] : [NAVY, '#1f4b86'], hot = ACCENT[team];
    if (name === 'three') {
      this.stripes(a, b, 420);
      if (t < 0.95) {
        const k = t / 0.75, x = 120 + 860 * Math.min(1, k), y = 330 - 290 * Math.sin(Math.min(1, k) * 2.5) + (k > 1 ? (k - 1) * 260 : 0);
        for (let i = 5; i > 0; i--) { c.globalAlpha = 0.12 * (6 - i); const q = Math.max(0, Math.min(1, k) - i * 0.035); this.ball(120 + 860 * q, 330 - 290 * Math.sin(q * 2.5), 40, 0); }
        c.globalAlpha = 1; this.ball(x, y, 46, t * 14); this.hoop(990, 175, 74, k > 1 ? Math.sin(t * 40) * 9 : 0);
        return;
      }
      const s = spring((t - 0.95) / 0.35);
      c.save(); c.translate(210, 184); c.rotate(-0.08); c.scale(s * 1.05, s * 1.05); this.text('3', 0, 8, 380, hot, { edge: DEEP, italic: true }); c.restore();
      this.letters('THREE!', 740, 140, 200, WHITE, t - 1.05, 5);
      this.text(text, 740, 286, 58, hot, { fit: 700 });
      return;
    }
    if (name === 'dunk') {
      const hit = 0.45, after = t - hit, shake = after > 0 ? Math.max(0, 1 - after * 1.8) * 20 : 0;
      c.translate(Math.sin(time * 90) * shake, Math.cos(time * 73) * shake);
      this.rays(a, b, W / 2, 120);
      if (after > 0) for (let i = 0; i < 3; i++) { const r = (after * 700 - i * 90); if (r > 0) { c.globalAlpha = Math.max(0, 0.7 - r / 900); c.strokeStyle = hot; c.lineWidth = 22; c.beginPath(); c.ellipse(W / 2, 120, r, r * 0.45, 0, 0, 7); c.stroke(); } }
      c.globalAlpha = 1;
      if (t < 0.9) { this.hoop(W / 2, 150, 110, after > 0 ? Math.sin(t * 50) * 18 : 0); this.ball(W / 2, after < 0 ? -80 + 190 * (t / hit) ** 2 : 150 + after * 620, 60, t * 6); return; }
      this.letters('SLAM DUNK!', W / 2, 150, 210, hot, t - 0.9, 6);
      this.text(text, W / 2, 302, 58, WHITE, { fit: 900 });
      return;
    }
    if (name === 'steal' || name === 'tip') {
      this.stripes(a, b, 900);
      const x = W / 2 + (1 - ease(t / 0.3)) * -900 + Math.max(0, t - LENGTH[name] + 0.3) * 4000;
      this.text(name === 'tip' ? 'GAME ON!' : 'STEAL!', x, 168, 230, hot, { italic: true, edge: DEEP, fit: 1000 }); this.text(text || NAMES[team], x, 310, 56, WHITE, { fit: 900 });
      return;
    }
    if (name === 'defense') {
      this.waves(DEEP, '#1f4b86', 2.4);
      const beat = (time * 1.9) % 1, big = 1 + 0.12 * (1 - beat);
      c.save(); c.translate(W / 2, 168); c.scale(big, big); this.text(Math.floor(time * 1.9) % 4 < 2 ? 'DE-' : 'FENSE!', 0, 0, 230, GOLD, { italic: true, edge: DEEP }); c.restore();
      for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? WHITE : SKY; c.fillRect(i * 80 + 24, 300 - 26 * Math.abs(Math.sin(time * 6 + i)), 32, 80); }
      return;
    }
    if (name === 'horn') {
      const on = Math.sin(t * 26) > 0; c.fillStyle = on ? '#c9271b' : DEEP; c.fillRect(0, 0, W, H);
      this.text(text, W / 2, H / 2, 170, WHITE, { fit: 1080, italic: true });
      return;
    }
    // Whistles.
    this.waves(name === 'foul' ? DEEP : '#3a2208', name === 'foul' ? (team ? CARDINAL : SKY) : '#ff8a2b', 1.4);
    const x = W / 2 + (1 - ease(t / 0.35)) * 700;
    this.text(name === 'foul' ? `FOUL ON ${NAMES[1 - team]}` : 'SHOT CLOCK VIOLATION', x, 140, 130, WHITE, { fit: 1100, edge: DEEP });
    this.text(text, W - x, 256, 64, name === 'foul' ? hot : '#ffb13d', { fit: 1050 });
  }

  // ---- Breaks ----
  private pause(): void {
    const { c, match, time, entered } = this, { stage, left, score, tally, winner } = match, tip = TIPS[Math.floor(time / 7) % TIPS.length];
    const versus = (y: number, size: number): void => { this.text(`${NAMES[0]}  ${score[0]}`, W / 2 - 46, y, size, GOLD, { align: 'right', fit: 540 }); this.text(`${score[1]}  ${NAMES[1]}`, W / 2 + 46, y, size, USC, { align: 'left', fit: 540 }); this.text('–', W / 2, y, size, WHITE); };
    const swim = (x: number, y: number, size: number): void => { c.save(); c.translate(x, y + Math.sin(time * 2 + x) * 10); c.rotate(Math.sin(time * 1.3 + x) * 0.16); c.fillStyle = GOLD; trident(c, size); c.restore(); };
    if (stage === 'final') {
      if (winner === 0) {
        this.rays(NAVY, '#1f4b86');
        const page = entered > 14 && Math.floor(entered / 8) % 2 === 0;
        if (page) this.stars(); else {
          swim(120, 150, 230); swim(W - 120, 150, 230);
          this.letters('TRITONS WIN!', W / 2, 140, 190, GOLD, entered, 9);
          this.text(`FINAL   ${score[0]} – ${score[1]}`, W / 2, 292, 76, WHITE);
        }
        this.confetti(entered, [GOLD, WHITE, SKY, '#ffe27a']);
      } else {
        this.rays(CARDINAL, '#5f0f18');
        if (entered > 14 && Math.floor(entered / 8) % 2 === 0) this.stars(); else { this.letters('USC WINS', W / 2, 140, 190, USC, entered, 5); this.text(`FINAL   ${score[1]} – ${score[0]}   ·   GOOD GAME, TRITONS`, W / 2, 292, 60, WHITE, { fit: 1080 }); }
      }
      return;
    }
    if (stage === 'warmup') {
      this.waves(NAVY, SKY);
      const k = ease(entered / 0.8);
      this.text('UC SAN DIEGO', W / 2 - 70 - (1 - k) * 700, 74, 86, GOLD, { align: 'right', fit: 500, edge: DEEP }); this.text('USC', W / 2 + 70 + (1 - k) * 700, 74, 86, USC, { align: 'left', edge: DEEP }); this.text('V', W / 2, 74, 54, WHITE);
      this.text('TIP-OFF IN', W / 2, 152, 40, WHITE); this.text(breakText(left), W / 2, 236, 140, WHITE); this.text(tip, W / 2, 338, 34, '#cfe0f4', { fit: 1000 });
      swim(110, 220, 190); swim(W - 110, 220, 190);
      return;
    }
    if (stage === 'halftime') {
      this.waves(NAVY, SKY);
      this.letters('HALFTIME', 330, 84, 124, GOLD, entered, 6);
      this.text(breakText(left), 330, 206, 150, left < 10 && Math.sin(time * 8) > 0 ? '#ff6a5a' : WHITE); this.text('UNTIL THE SECOND HALF', 330, 296, 30, '#cfe0f4');
      const page = Math.floor(time / 6) % 3;
      c.fillStyle = 'rgba(11,24,48,0.72)'; c.fillRect(640, 28, 544, 270);
      if (page < 2) {
        this.text(NAMES[0], 740, 64, 36, GOLD, { fit: 180 }); this.text(NAMES[1], 1084, 64, 36, USC, { fit: 180 });
        const rows: [string, string, string][] = page === 0 ? [['POINTS', String(score[0]), String(score[1])], ['BASKETS', `${tally[0].made} OF ${tally[0].tries}`, `${tally[1].made} OF ${tally[1].tries}`]] : [['THREES', String(tally[0].threes), String(tally[1].threes)], ['REBOUNDS', String(tally[0].boards), String(tally[1].boards)]];
        rows.forEach(([label, l, r], i) => { const y = 134 + i * 92, size = page === 0 && i ? 48 : 72; this.text(l, 740, y, size, WHITE, { fit: 190 }); this.text(r, 1084, y, size, WHITE, { fit: 190 }); this.text(label, 912, y, 28, '#cfe0f4'); });
      } else { this.text('ON THE FLOOR', 912, 90, 38, '#cfe0f4'); this.text('TRITON SPIRIT', 912, 160, 84, GOLD, { fit: 500 }); this.text('SQUAD', 912, 238, 84, WHITE, { fit: 500 }); }
      this.text(tip, W / 2, 338, 32, '#cfe0f4', { fit: 1100 });
      return;
    }
    // Timeouts, and the wait before overtime.
    const { caller } = match, over = stage === 'overtime';
    this.waves(caller === 1 ? CARDINAL : NAVY, caller === 1 ? '#d23a48' : SKY, 1.5);
    this.letters(over ? 'OVERTIME!' : caller < 0 ? 'TIMEOUT' : `${NAMES[caller]} TIMEOUT`, W / 2, 66, 104, caller === 1 ? USC : GOLD, entered, 5);
    this.text(breakText(left), W / 2, 178, 136, WHITE); versus(272, 56);
    this.text(over ? 'Five more minutes decide it' : tip, W / 2, 338, 32, '#cfe0f4', { fit: 1100 });
    swim(110, 180, 170); swim(W - 110, 180, 170);
  }
  /** Best scorers of the game. */
  private stars(): void {
    const { c, match } = this;
    this.text('TOP SCORERS', W / 2, 54, 58, WHITE);
    for (const t of [0, 1]) {
      const { points } = match.tally[t], best = points.map((p, n) => ({ p, n })).sort((x, y) => y.p - x.p).slice(0, 2), x = t ? 908 : 308;
      c.fillStyle = 'rgba(11,24,48,0.72)'; c.fillRect(x - 268, 96, 536, 244);
      this.text(NAMES[t], x, 132, 44, ACCENT[t]);
      best.forEach(({ p, n }, i) => { this.text(`NO. ${NUMBERS[n]}`, x - 230, 204 + i * 84, 58, WHITE, { align: 'left' }); this.text(`${p} POINTS`, x + 230, 204 + i * 84, 58, ACCENT[t], { align: 'right' }); });
    }
  }
}
