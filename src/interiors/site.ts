/** What the campus needs to know about a room before anyone goes in. Plain data: node scripts read it too, so import nothing here. */

/**
 * A room is drawn this far above its building. Move it straight down by this much and it fits the real walls, which is what
 * lets the windows outside show it in the right place.
 */
export const LIFT = 100;

/** Glass seen from outside, standing left to right as the passer-by sees it. World metres, 1 to 3 cm in front of the glass as drawn. */
export interface Pane { from: readonly [x: number, z: number]; to: readonly [x: number, z: number]; y0: number; y1: number }

/**
 * One picture of a room for its windows, taken all round from `eye` together with the distance to everything in it.
 * The windows trace into it, so the room shifts behind the glass as you walk past.
 */
export interface RoomView {
  id: string;
  /** World metres at the real building, not lifted: 1.5 to 3 m inside the glass, at head height, clear of furniture. Used where `standpoint` finds no place outdoors. */
  eye: readonly [x: number, y: number, z: number];
  panes: readonly Pane[];
  /** Id of another view whose picture serves here too, for floors that look alike. `eye` is then where that picture would have been taken on this floor. */
  like?: string;
  /** A picture from outdoors hangs this many metres behind the glass. About where most of the furniture stands; 6 if left out. */
  deep?: number;
  /** Always take the picture from `eye`. Needed for glass that goes round corners and for a picture that serves other views too. */
  inside?: boolean;
  /** How far away the view still shows, in metres. */
  reach?: number;
  /** Share of the room that gets through the glass by day, 0 to 1. Geisel's coated panes mirror the sky and show next to nothing before dark: about 0.05. */
  clear?: number;
}

export interface InteriorSite {
  id: string;
  /** Shown while inside. */
  title: string;
  /** Smaller line under it. */
  note?: string;
  /** Ids of the campus doors (`DoorPortalSpec.id`) that lead here. */
  doors: readonly string[];
  views: readonly RoomView[];
  /** How near the glass has to be for the real room to be drawn behind it, in metres. 30 if left out. */
  live?: number;
}

/** An upright plane with its normal pointing outdoors: `x * nx + z * nz = d`. Some panes stand back a little, as far as `back`. */
export interface GlassPlane { nx: number; nz: number; d: number; back: number }
const planeOf = ({ from: [ax, az], to: [bx, bz] }: Pane): GlassPlane => {
  const l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l, d = ax * nx + az * nz;
  return { nx, nz, d, back: d };
};

/** Gives every flat run of glass a view of its own, called after the first with a number behind. For glass that goes round corners. */
export function flatViews(views: readonly RoomView[]): RoomView[] {
  return views.flatMap((view) => {
    const runs: { plane: GlassPlane; panes: Pane[] }[] = [];
    for (const pane of view.panes) {
      const plane = planeOf(pane), run = runs.find((one) => one.plane.nx * plane.nx + one.plane.nz * plane.nz > 0.996 && Math.abs(one.plane.d - plane.d) < 1.2);
      if (run) run.panes.push(pane); else runs.push({ plane, panes: [pane] });
    }
    return runs.map(({ panes }, i) => ({ ...view, panes, id: i ? `${view.id}_${i + 1}` : view.id }));
  });
}

/**
 * Where the picture of a view is taken. That is outdoors, a few metres in front of the glass, where people stand, with everything
 * before the glass cut away: a picture from inside the room would bend whatever stands near it. It hangs behind the glass like a
 * backdrop, `away` metres from `eye`. Without `glass` the picture is taken from `eye` in the room and needs distances.
 */
export function standpoint(view: RoomView): { eye: [x: number, y: number, z: number]; glass: GlassPlane | null; away: number } {
  const all = view.panes.map(planeOf), [first] = all;
  if (view.like || view.inside || all.some(({ nx, nz }) => nx * first.nx + nz * first.nz < 0.99)) return { eye: [...view.eye], glass: null, away: 0 };
  const glass = { ...first, d: Math.max(...all.map(({ d }) => d)), back: Math.min(...all.map(({ d }) => d)) };
  // Along the glass, seen from outside to the right.
  const along = view.panes.flatMap(({ from, to }) => [from, to]).map(([x, z]) => x * glass.nz - z * glass.nx), left = Math.min(...along), right = Math.max(...along);
  const before = Math.min(7, Math.max(3.5, (right - left) * 0.5)), u = (left + right) / 2, d = glass.d + before;
  return { eye: [u * glass.nz + d * glass.nx, Math.min(...view.panes.map(({ y0 }) => y0)) + 1.6, d * glass.nz - u * glass.nx], glass, away: before + (view.deep ?? 6) };
}
