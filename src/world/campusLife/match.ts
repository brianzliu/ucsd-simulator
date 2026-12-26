/**
 * The clock and rules of a men's college game: two halves of 20 minutes, 30 seconds to shoot, breaks at the first
 * whistle after 16, 12, 8 and 4 minutes, and five more minutes when it ends level. Halftime is shortened from 15 minutes to 3.
 */
export type Stage = 'warmup' | 'play' | 'timeout' | 'halftime' | 'overtime' | 'final';
export interface Tally { made: number; tries: number; threes: number; boards: number; /** Points of each player on the floor. */ points: number[] }
export interface MatchState { stage: Stage; half: number; clock: number; score: [number, number]; fouls: [number, number]; timeouts: [number, number]; tally: [Tally, Tally] }

export const HALF = 1200, OVERTIME = 300, SHOT = 30, SECOND_SHOT = 20, HALFTIME = 180, WARMUP = 90, FINALE = 60;
const MEDIA = [960, 720, 480, 240];
const tally = (points: number[] = [0, 0, 0, 0, 0]): Tally => ({ made: 0, tries: 0, threes: 0, boards: 0, points });

export class Match implements MatchState {
  stage: Stage = 'play';
  half = 1;
  clock = HALF;
  shot = SHOT;
  score: [number, number] = [0, 0];
  fouls: [number, number] = [0, 0];
  timeouts: [number, number] = [4, 4];
  tally: [Tally, Tally] = [tally(), tally()];
  /** Seconds left of the break, and since it began. */
  left = 0; since = 0;
  /** Who asked for the timeout. -1 is the one for television. */
  caller = -1;
  /** Points in a row, and whose. */
  private run: [team: number, points: number] = [0, 0];
  private media: number;

  constructor(from?: Partial<MatchState>, private readonly random: () => number = Math.random) {
    Object.assign(this, from);
    this.media = MEDIA.findIndex((at) => at < this.clock);
    if (this.stage !== 'play') this.rest(this.stage, 20);
  }

  get winner(): number { return this.score[0] >= this.score[1] ? 0 : 1; }
  /** Nobody needs a shot clock that would outlast the game clock. */
  get shotOff(): boolean { return this.clock < this.shot; }
  /** The clock keeps running after a basket until the last minute of the game. */
  get stopsOnBasket(): boolean { return this.half > 1 && this.clock < 60; }

  rest(stage: Stage, seconds: number, caller = -1): void { this.stage = stage; this.left = seconds; this.since = 0; this.caller = caller; }

  points(team: number, n: number, points: number): void {
    this.score[team] += points; this.tally[team].points[n] += points;
    if (points > 1) this.tally[team].made++;
    if (points === 3) this.tally[team].threes++;
    this.run = this.run[0] === team ? [team, this.run[1] + points] : [team, points];
  }

  /** Called at a whistle: is it time for the break that television wants? */
  pause(): boolean {
    if (this.half > 2 || this.media < 0 || this.clock > MEDIA[this.media]) return false;
    while (this.media >= 0 && this.clock <= MEDIA[this.media]) this.media = this.media + 1 < MEDIA.length ? this.media + 1 : -1;
    this.rest('timeout', 60);
    return true;
  }
  /** Called after a basket: does the other bench want to talk? */
  plead(team: number): boolean {
    const [mine, points] = this.run, behind = this.score[1 - team] - this.score[team];
    if (mine === team || !this.timeouts[team] || this.clock < 4 || !(points >= 7 || (this.clock < 60 && this.half > 1 && behind > 0)) || this.random() > 0.6) return false;
    this.timeouts[team]--; this.run = [team, 0];
    this.rest('timeout', 30, team);
    return true;
  }

  /** The horn has gone. */
  endPeriod(): 'half' | 'overtime' | 'final' {
    this.clock = 0;
    if (this.half === 1) { this.rest('halftime', HALFTIME); return 'half'; }
    if (this.score[0] === this.score[1]) { this.rest('overtime', 30); return 'overtime'; }
    this.rest('final', FINALE);
    return 'final';
  }
  /** Leaves a break. Returns what play goes on with. */
  resume(): 'tip' | 'second' | 'same' {
    const { stage } = this;
    this.stage = 'play'; this.shot = SHOT; this.left = 0;
    if (stage === 'timeout') return 'same';
    if (stage === 'halftime') { this.half = 2; this.clock = HALF; this.fouls = [0, 0]; this.media = 0; return 'second'; }
    if (stage === 'overtime') { this.half++; this.clock = OVERTIME; this.media = -1; return 'tip'; }
    Object.assign(this, { half: 1, clock: HALF, score: [0, 0], fouls: [0, 0], timeouts: [4, 4], tally: [tally(), tally()], media: 0, run: [0, 0] });
    return 'tip';
  }

  /** Plays a stretch of the game on paper, at about the pace of a real one. */
  private forward(seconds: number): void {
    for (const team of [0, 1]) for (let trips = Math.round(seconds / 38 + this.random() * 1.2); trips > 0; trips--) {
      const t = this.tally[team], n = Math.floor(this.random() * 5), r = this.random();
      t.tries++;
      if (r < 0.34) this.points(team, n, 2); else if (r < 0.45) this.points(team, n, 3); else if (r < 0.55) { this.score[team]++; t.points[n]++; this.fouls[1 - team]++; } else this.tally[this.random() < 0.7 ? 1 - team : team].boards++;
    }
    this.clock = Math.max(0, this.clock - seconds);
    while (this.media >= 0 && this.clock <= MEDIA[this.media]) this.media = this.media + 1 < MEDIA.length ? this.media + 1 : -1;
    this.run = [0, 0];
  }

  get aheadLabel(): string {
    const { stage, half, clock } = this;
    if (stage === 'play') return half === 1 ? clock > 60 ? 'Skip to the last minute of the half' : 'Skip to halftime' : clock > 120 ? 'Skip to the last two minutes' : 'Skip to the final buzzer';
    return { timeout: 'Skip the timeout', halftime: 'Skip to the second half', overtime: 'Skip to overtime', final: 'Skip to the next game', warmup: 'Skip to tip-off' }[stage];
  }
  /** Moves on to the next thing worth watching. True when that ends the period. */
  ahead(): boolean {
    if (this.stage !== 'play') { this.left = 0; return false; }
    const stop = this.half === 1 ? 60 : 120;
    if (this.clock > stop) { this.forward(this.clock - stop); this.shot = SHOT; return false; }
    this.forward(this.clock);
    if (this.half > 1 && this.score[0] === this.score[1]) this.points(this.random() < 0.7 ? 0 : 1, 0, 2);
    return true;
  }
  state(): MatchState { const { half, clock, score, fouls, timeouts, tally } = this; return this.stage === 'play' || this.stage === 'timeout' ? { stage: 'play', half, clock, score, fouls, timeouts, tally } : { stage: this.stage, half, clock, score, fouls, timeouts, tally }; }
}
