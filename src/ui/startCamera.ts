import * as THREE from 'three';
import { sampleElevation } from '../world/terrain';
import { arrival, lens, pose, STILL_SECONDS, WIPE, type Shot } from './loading/shots';

/** `hour` sets the light, `view` and `clear` push back the haze for shots from far away and high up, and `room` is inside the arena. */
interface CampusShot extends Shot { hour?: number; view?: number; clear?: number; room?: true }

/** The arena for its view: `load` fetches the code and returns what builds the room. */
interface Room { load(): Promise<() => void>; show(on: boolean): void; done(): void }

const ARENA_FLOOR = 100;

const SECONDS = 8;
/** After Geisel from Library Walk, the start screen goes round these. */
const SHOTS: CampusShot[] = [
  // Out over the ocean from the Gliderport.
  { x: -1420, z: -1010, up: 68, away: [135, 122], turn: [66, 84], pitch: [11, 9], fov: 50, hour: 16.6, view: 1.8, low: 3 },
  // UC San Diego against USC in LionTree Arena.
  { x: -145, z: -459, up: 1.6, away: [19, 16], turn: [-62, -28], pitch: [13, 10], fov: 50, room: true, low: 1 },
  // Club stalls and people on Library Walk.
  { x: 7, z: 122, up: 1.7, away: [17, 15], turn: [14, -10], pitch: [6, 5], fov: 45, low: 1.8 },
  // The whole campus from above.
  { x: -60, z: 60, up: 0, away: [640, 540], turn: [-30, 4], pitch: [36, 31], fov: 45, view: 2, clear: 3.2 },
  // Tritons against Irvine on the football pitch.
  { x: -183, z: -965, up: 1, away: [44, 36], turn: [62, 40], pitch: [13, 11], fov: 45, view: 1.4, low: 2 },
  // Scripps Pier at sunset.
  { x: -1640, z: 1590, up: 0, away: [300, 260], turn: [104, 92], pitch: [16, 14], fov: 45, hour: 17.95, view: 1.4 },
  // Beach volleyball in Revelle.
  { x: -422.4, z: 365.1, up: 1.4, away: [18, 15], turn: [60, 36], pitch: [10, 8], fov: 45, low: 1.8 },
  // A picnic on the lawn at Seventh College.
  { x: -528, z: -508, up: 1.2, away: [12, 10], turn: [30, 6], pitch: [12, 10], fov: 45, low: 1.8 },
  // Around Geisel.
  { x: 6, z: 2, up: 16, away: [215, 190], turn: [128, 160], pitch: [15, 12], fov: 45, view: 1.9 },
];

/**
 * Camera of the start screen. It takes over the loading screen's last move at the very pose that screen
 * shows, then cuts between views of campus with the same wipe.
 */
export class StartCamera {
  /** What the picture is about: shadows, haze and people gather around it. */
  readonly focus = new THREE.Vector3(4, 0, 60);
  hour: number | undefined;
  view = 1;
  /** How many times farther than usual the haze stands back, for the view from high up. */
  clear = 1;
  private index = -1;
  private build: (() => void) | null = null;

  private shotAt = 0;
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly cover = document.createElement('canvas');
  /** Frames to draw under the cover before it goes, so a slow first frame of a new view stays hidden. */
  private coverFrames = 0;

  constructor(private readonly camera: THREE.PerspectiveCamera, private readonly picture: HTMLCanvasElement, private readonly arrivedAt: number, private readonly room: Room) {
    this.cover.className = 'ucsd-start-cover';
    this.cover.setAttribute('aria-hidden', 'true');
    this.cover.hidden = true;
    picture.after(this.cover);
  }

  /** The loading screen is leaving: the first view now lasts as long as the others. */
  begin(): void {
    this.shotAt = performance.now();
    if (!this.still) this.room.load().then((build) => { this.build = build; }, () => {});
  }

  /** Cuts to one of the views. */
  show(index: number): void {
    this.coverUp();
    // The arena is left out until its code is here.
    this.index = SHOTS[index]?.room && !this.build ? index + 1 : index;
    if (this.index >= SHOTS.length) this.index = -1;
    const inside = Boolean(SHOTS[this.index]?.room);
    if (inside) this.build!();
    this.room.show(inside);
    this.shotAt = performance.now();
  }

  /** Call before drawing. */
  place(): void {
    const { camera } = this, shot = SHOTS[this.index];
    const t = (performance.now() - this.shotAt) / 1000 / SECONDS;
    const { eye, target, fov } = shot ? pose(shot, Math.min(1.2, t), shot.room ? () => ARENA_FLOOR : sampleElevation) : arrival(this.still ? STILL_SECONDS : (Date.now() - this.arrivedAt) / 1000);
    const width = window.innerWidth, height = Math.max(1, window.innerHeight), set = lens(fov, width / height);
    camera.position.set(...eye);
    camera.lookAt(...target);
    camera.fov = set.fov;
    camera.aspect = width / height;
    camera.setViewOffset(width, height, -set.shift[0] * width / 2, set.shift[1] * height / 2, width, height);
    if (shot) this.focus.set(...target);
    this.hour = shot?.hour;
    this.view = shot?.view ?? 1;
    this.clear = shot?.clear ?? 1;
  }

  /** Call straight after drawing, while the picture can still be copied. */
  drawn(): void {
    if (this.coverFrames && --this.coverFrames === 0) this.uncover();
    if (this.still || !this.shotAt || performance.now() - this.shotAt < SECONDS * 1000) return;
    this.show(this.index + 1 < SHOTS.length ? this.index + 1 : -1);
  }

  /** Hands the camera to the game. Call straight after drawing. */
  leave(fov: number): void {
    this.coverUp();
    this.room.done();
    this.camera.clearViewOffset();
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
    this.coverFrames = 0;
    requestAnimationFrame(() => requestAnimationFrame(() => this.uncover(true)));
  }

  private coverUp(): void {
    this.cover.getAnimations().forEach((animation) => animation.cancel());
    this.cover.width = this.picture.width;
    this.cover.height = this.picture.height;
    this.cover.getContext('2d')?.drawImage(this.picture, 0, 0);
    this.cover.hidden = false;
    this.coverFrames = 3;
  }

  private uncover(last = false): void {
    const wipe = this.cover.animate([{ clipPath: 'inset(0)' }, { clipPath: 'inset(0 0 0 100%)' }], { duration: this.still ? 1 : WIPE * 1000, easing: 'ease-in-out', fill: 'forwards' });
    wipe.onfinish = () => { if (last) this.cover.remove(); else this.cover.hidden = true; };
  }
}
