import type { GeoCoord } from '../types/world';
import { geoToWorld } from './projection';
import { roadNetwork } from './roadNetwork';
import { sampleElevation } from './terrain';

/**
 * Blue Line alignment through UC San Diego, ordered south -> north-east.
 * Source: OpenStreetMap `railway=light_rail` ways (Blue Line, bridge/layer tags), chained end-to-end
 * by endpoint matching; parallel up/down ways collapse to one centerline. Verified against NAIP
 * orthoimagery (the corridor follows the real elevated trackway).
 */
/** Rail top above the ground at the north stairs of Central Campus, which sets the grade there. */
export const BLUE_LINE_RAIL_TOP_M = 6.0;
/** The same elsewhere: room for a bus under the girder. */
const CLEAR_M = 7;
/** Middle of each track, right and left of the centreline. Trains keep right. */
export const BLUE_LINE_TRACK_CENTER_M = 2.15;
export const BLUE_LINE_TRACK_OFFSETS_M = [-2.87, -1.43, 1.43, 2.87] as const;

export interface TrolleyStation {
  id: string;
  /** Name on the signs, split where the longer ones break. */
  name: string;
  coord: GeoCoord;
  /** Turn that lays local +Z along the track towards San Ysidro. */
  rotationDeg: number;
  platformHalfLength: number;
}
export const CENTRAL_CAMPUS_STATION = {
  id: 'trolley_station',
  name: 'UC San Diego Central Campus',
  coord: { lat: 32.878386, lon: -117.231818 },
  rotationDeg: 9.4,
  platformHalfLength: 34,
} as const;
/** The three stations on the modelled stretch, from south to north-east. Positions from NAIP. */
export const TROLLEY_STATIONS: readonly TrolleyStation[] = [
  { id: 'trolley_station_va', name: 'VA Medical Center', coord: { lat: 32.874226, lon: -117.229879 }, rotationDeg: -23.7, platformHalfLength: 34 },
  CENTRAL_CAMPUS_STATION,
  { id: 'trolley_station_health', name: 'UC San Diego Health La Jolla', coord: { lat: 32.881868, lon: -117.223551 }, rotationDeg: -112.9, platformHalfLength: 34 },
];

export const BLUE_LINE_LATLON: ReadonlyArray<readonly [number, number]> = [
  [32.8620941, -117.2296017],
  [32.8622594, -117.2295837],
  [32.8623779, -117.2295652],
  [32.8626657, -117.2295397],
  [32.8628145, -117.2295338],
  [32.8629477, -117.2295356],
  [32.8630706, -117.2295471],
  [32.8631865, -117.2295664],
  [32.8632777, -117.2295894],
  [32.8634023, -117.2296279],
  [32.8635185, -117.2296735],
  [32.8636055, -117.2297102],
  [32.8636961, -117.2297558],
  [32.8637751, -117.2297968],
  [32.8638813, -117.2298611],
  [32.8640105, -117.2299347],
  [32.8643711, -117.2301352],
  [32.8644751, -117.2301971],
  [32.8646260, -117.2302593],
  [32.8647233, -117.2302943],
  [32.8648451, -117.2303301],
  [32.8650270, -117.2303693],
  [32.8651554, -117.2303854],
  [32.8651601, -117.2303861],
  [32.8652762, -117.2303950],
  [32.8653852, -117.2303971],
  [32.8656388, -117.2304116],
  [32.8660922, -117.2304288],
  [32.8663434, -117.2304184],
  [32.8664201, -117.2304168],
  [32.8672866, -117.2303860],
  [32.8673676, -117.2303836],
  [32.8675388, -117.2303767],
  [32.8676630, -117.2303733],
  [32.8678102, -117.2303629],
  [32.8679036, -117.2303533],
  [32.8679650, -117.2303425],
  [32.8680809, -117.2303156],
  [32.8681604, -117.2302938],
  [32.8682615, -117.2302589],
  [32.8683452, -117.2302285],
  [32.8684303, -117.2301980],
  [32.8685837, -117.2301166],
  [32.8686990, -117.2300572],
  [32.8687805, -117.2300213],
  [32.8688657, -117.2299936],
  [32.8689512, -117.2299745],
  [32.8690224, -117.2299600],
  [32.8691336, -117.2299514],
  [32.8694606, -117.2299448],
  [32.8697474, -117.2299490],
  [32.8701960, -117.2299422],
  [32.8704463, -117.2299398],
  [32.8709646, -117.2299390],
  [32.8711729, -117.2299498],
  [32.8713499, -117.2299561],
  [32.8714664, -117.2299694],
  [32.8715788, -117.2299828],
  [32.8716896, -117.2300070],
  [32.8718958, -117.2300512],
  [32.8724597, -117.2302181],
  [32.8726721, -117.2302826],
  [32.8727711, -117.2303091],
  [32.8728547, -117.2303294],
  [32.8729400, -117.2303420],
  [32.8730237, -117.2303503],
  [32.8731270, -117.2303486],
  [32.8732146, -117.2303375],
  [32.8733227, -117.2303194],
  [32.8734064, -117.2302946],
  [32.8735229, -117.2302455],
  [32.8736224, -117.2301948],
  [32.8737032, -117.2301535],
  [32.8737895, -117.2301073],
  [32.8743963, -117.2297910],
  [32.8746036, -117.2296920],
  [32.8746690, -117.2296587],
  [32.8747907, -117.2296031],
  [32.8749943, -117.2295092],
  [32.8751289, -117.2294563],
  [32.8752372, -117.2294300],
  [32.8753346, -117.2294151],
  [32.8754361, -117.2294042],
  [32.8755401, -117.2294064],
  [32.8756345, -117.2294156],
  [32.8757626, -117.2294433],
  [32.8758736, -117.2294773],
  [32.8759518, -117.2295183],
  [32.8760324, -117.2295605],
  [32.8760982, -117.2295993],
  [32.8761912, -117.2296658],
  [32.8762829, -117.2297609],
  [32.8763341, -117.2298174],
  [32.8764092, -117.2299123],
  [32.8764812, -117.2300090],
  [32.8765274, -117.2300940],
  [32.8765606, -117.2301570],
  [32.8765895, -117.2302259],
  [32.8766173, -117.2303037],
  [32.8766527, -117.2304092],
  [32.8767393, -117.2306682],
  [32.8767812, -117.2307777],
  [32.8768123, -117.2308558],
  [32.8768485, -117.2309284],
  [32.8768965, -117.2310273],
  [32.8769456, -117.2311060],
  [32.8769992, -117.2311808],
  [32.8770476, -117.2312418],
  [32.8771097, -117.2313159],
  [32.8771838, -117.2313879],
  [32.8772536, -117.2314513],
  [32.8773257, -117.2315052],
  [32.8774105, -117.2315574],
  [32.8774768, -117.2315971],
  [32.8775557, -117.2316298],
  [32.8776489, -117.2316605],
  [32.8777396, -117.2316895],
  [32.8779509, -117.2317310],
  [32.8787210, -117.2318820],
  [32.8788624, -117.2319095],
  [32.8790261, -117.2319388],
  [32.8791009, -117.2319486],
  [32.8791784, -117.2319601],
  [32.8792629, -117.2319609],
  [32.8793499, -117.2319545],
  [32.8794234, -117.2319436],
  [32.8795236, -117.2319174],
  [32.8796055, -117.2318926],
  [32.8796969, -117.2318569],
  [32.8797960, -117.2318037],
  [32.8798821, -117.2317506],
  [32.8799663, -117.2316827],
  [32.8800338, -117.2316096],
  [32.8801092, -117.2315160],
  [32.8801695, -117.2314304],
  [32.8802254, -117.2313300],
  [32.8802788, -117.2312338],
  [32.8803292, -117.2311207],
  [32.8803836, -117.2309893],
  [32.8804416, -117.2308463],
  [32.8805616, -117.2305517],
  [32.8808358, -117.2298891],
  [32.8810845, -117.2292777],
  [32.8811770, -117.2290476],
  [32.8812635, -117.2288194],
  [32.8813757, -117.2285062],
  [32.8813958, -117.2284507],
  [32.8814622, -117.2282823],
  [32.8815474, -117.2280787],
  [32.8816124, -117.2279395],
  [32.8816272, -117.2279059],
  [32.8817385, -117.2276577],
  [32.8818448, -117.2274037],
  [32.8819696, -117.2270927],
  [32.8820506, -117.2268841],
  [32.8820814, -117.2268001],
  [32.8821184, -117.2266944],
  [32.8821521, -117.2265950],
  [32.8821852, -117.2264802],
  [32.8822179, -117.2263579],
  [32.8822480, -117.2262173],
  [32.8822710, -117.2260884],
  [32.8822901, -117.2259625],
  [32.8823055, -117.2258154],
  [32.8823154, -117.2256720],
  [32.8823198, -117.2255251],
  [32.8823175, -117.2253501],
  [32.8823087, -117.2251791],
  [32.8822938, -117.2250299],
  [32.8822749, -117.2248903],
  [32.8822561, -117.2247709],
  [32.8822271, -117.2246331],
  [32.8821987, -117.2245247],
  [32.8821702, -117.2244211],
  [32.8821372, -117.2243176],
  [32.8819993, -117.2239193],
  [32.8816752, -117.2230080],
  [32.8814190, -117.2222847],
  [32.8813277, -117.2220252],
  [32.8813083, -117.2219620],
  [32.8812804, -117.2218726],
  [32.8812611, -117.2218015],
  [32.8812406, -117.2217228],
  [32.8812223, -117.2216456],
  [32.8812053, -117.2215683],
  [32.8811929, -117.2215005],
  [32.8811815, -117.2214299],
  [32.8811723, -117.2213574],
  [32.8811619, -117.2212610],
  [32.8811538, -117.2211425],
  [32.8811427, -117.2209022],
  [32.8811282, -117.2206044],
];

/** A point of the double track's centreline: `y` is the top of the rails and (tx, tz) points towards UTC. */
export interface TrackPoint { x: number; y: number; z: number; tx: number; tz: number; s: number }

const STEP = 3;
/** No light-rail grade is steeper. */
const MAX_GRADE = 0.055;

function gaussian(values: readonly number[], sigma: number): number[] {
  const reach = Math.ceil(sigma * 2.6), weights = Array.from({ length: reach * 2 + 1 }, (_, i) => Math.exp(-((i - reach) ** 2) / (2 * sigma * sigma)));
  return values.map((_, i) => {
    let sum = 0, total = 0;
    for (let k = -reach; k <= reach; k++) {
      const v = values[Math.min(values.length - 1, Math.max(0, i + k))];
      sum += v * weights[k + reach];
      total += weights[k + reach];
    }
    return sum / total;
  });
}

function layTrack(): TrackPoint[] {
  const raw = BLUE_LINE_LATLON.map(([lat, lon]) => geoToWorld({ lat, lon }));
  const xs: number[] = [], zs: number[] = [];
  let carry = 0;
  for (let i = 1; i < raw.length; i++) {
    const a = raw[i - 1], b = raw[i], length = Math.hypot(b.x - a.x, b.z - a.z);
    for (; carry < length; carry += STEP) {
      xs.push(a.x + (b.x - a.x) * carry / length);
      zs.push(a.z + (b.z - a.z) * carry / length);
    }
    carry -= length;
  }
  // Rounds the corners of the mapped line into the easements a train needs.
  const x = gaussian(xs, 3), z = gaussian(zs, 3);
  const track = x.map((px, i): TrackPoint => {
    const a = Math.max(0, i - 1), b = Math.min(x.length - 1, i + 1), dx = x[b] - x[a], dz = z[b] - z[a], length = Math.hypot(dx, dz) || 1;
    return { x: px, y: 0, z: z[i], tx: dx / length, tz: dz / length, s: 0 };
  });
  for (let i = 1; i < track.length; i++) track[i].s = track[i - 1].s + Math.hypot(track[i].x - track[i - 1].x, track[i].z - track[i - 1].z);

  // The guideway bridges dips and rides over the rises between them, instead of copying the ground.
  const roads = roadNetwork();
  const ground = track.map((p) => Math.max(sampleElevation(p.x, p.z),
    ...(roads?.near(p.x, p.z, 14) ?? []).filter(({ station }) => station.bridge).map(({ station }) => station.y)) + CLEAR_M);
  const span = Math.round(24 / STEP);
  let grade = gaussian(ground.map((_, i) => Math.max(...ground.slice(Math.max(0, i - span), i + span + 1))), 45 / STEP);

  for (const station of TROLLEY_STATIONS) {
    const at = geoToWorld(station.coord), yaw = station.rotationDeg * Math.PI / 180, sin = Math.sin(yaw), cos = Math.cos(yaw);
    const reach = station.platformHalfLength + 6;
    let line: (along: number) => number;
    if (station.id === CENTRAL_CAMPUS_STATION.id) {
      // Anchored to the lidar grade at the north stairs: the bare-earth DEM drops into Pepper Canyon beneath the bridge.
      const end = -station.platformHalfLength - 4, north = sampleElevation(at.x + end * sin, at.z + end * cos);
      line = (along) => north + BLUE_LINE_RAIL_TOP_M - (along - end) * 0.012;
    } else {
      const near = track.map((p, i) => Math.hypot(p.x - at.x, p.z - at.z) < reach ? grade[i] : NaN).filter((v) => !Number.isNaN(v));
      const level = near.reduce((a, b) => a + b, 0) / near.length;
      line = () => level;
    }
    grade = grade.map((y, i) => {
      const p = track[i], along = (p.x - at.x) * sin + (p.z - at.z) * cos, away = Math.hypot(p.x - at.x, p.z - at.z);
      if (away > reach + 160) return y;
      const held = line(Math.min(reach, Math.max(-reach, along)));
      const run = Math.max(60, Math.abs(y - held) / 0.03), t = Math.min(1, Math.max(0, (away - reach) / Math.min(run, 160)));
      return held + (y - held) * t * t * (3 - 2 * t);
    });
  }
  for (let i = 1; i < grade.length; i++) grade[i] = Math.max(grade[i], grade[i - 1] - MAX_GRADE * STEP);
  for (let i = grade.length - 2; i >= 0; i--) grade[i] = Math.max(grade[i], grade[i + 1] - MAX_GRADE * STEP);
  track.forEach((p, i) => { p.y = grade[i]; });
  return track;
}

let laid: TrackPoint[] | null = null;
/** The laid track, worked out once the terrain is loaded. */
export function blueLineTrack(): readonly TrackPoint[] { return laid ??= layTrack(); }

/** The track `s` metres from the south end, moved `side` metres to the right of the way towards UTC. */
export function sampleBlueLine(s: number, side = 0): TrackPoint {
  const track = blueLineTrack(), last = track.length - 1;
  let low = 0, high = last;
  while (high - low > 1) { const mid = (low + high) >> 1; if (track[mid].s <= s) low = mid; else high = mid; }
  const a = track[low], b = track[high], t = Math.min(1, Math.max(0, (s - a.s) / (b.s - a.s)));
  const tx = a.tx + (b.tx - a.tx) * t, tz = a.tz + (b.tz - a.tz) * t, length = Math.hypot(tx, tz);
  return {
    x: a.x + (b.x - a.x) * t - tz / length * side, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t + tx / length * side,
    tx: tx / length, tz: tz / length, s: a.s + (b.s - a.s) * t,
  };
}

/** Metres along the track of the point nearest to (x, z). */
export function alongBlueLine(x: number, z: number): number {
  const track = blueLineTrack();
  let best = Infinity, s = 0;
  for (let i = 1; i < track.length; i++) {
    const a = track[i - 1], b = track[i], dx = b.x - a.x, dz = b.z - a.z;
    const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    const d = (a.x + dx * t - x) ** 2 + (a.z + dz * t - z) ** 2;
    if (d < best) { best = d; s = a.s + (b.s - a.s) * t; }
  }
  return s;
}

/** Height of the rail tops beside (x, z). */
export function sampleBlueLineRailElevation(x: number, z: number): number {
  return sampleBlueLine(alongBlueLine(x, z)).y;
}
