#!/usr/bin/env python3
"""Builds src/world/marshallSite.json from the photogrammetry rasters and site_data.py.

usage: build_site.py <core.npz> <game_ground.bin> [preview.png]
core.npz comes from ortho.py (0.1 m height and colour); game_ground.bin from game_grid.mjs (0.5 m survey ground).
"""
import base64, json, os, sys, zlib
import warnings
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
import matplotlib
matplotlib.use('Agg')
from matplotlib import contour as _c  # noqa: F401
import contourpy
from site_data import *

warnings.filterwarnings('ignore', message='All-NaN')
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '../../../../..'))
R = 0.1            # raster step
G = 0.5            # ground patch step
Y_SHIFT = -112.608 + 0.75   # mesh datum (EGM96) to game height, checked against the lidar DEM at 14 paved spots
STEP = 0.22        # a level change taller than this is built as a wall, not a slope

d = np.load(sys.argv[1]); X0, Z0 = float(d['x0']), float(d['z0'])
raw = d['h'].astype(float); void = raw < -1e8
h = np.where(void, np.nan, raw + Y_SHIFT); rgb = d['rgb'].astype(float)
Hn, Wn = h.shape
meta = json.load(open(sys.argv[2] + '.json')); dem = np.fromfile(sys.argv[2], np.float32).reshape(2, Hn // 5, Wn // 5)[0]
px = lambda p: ((p[0] - X0) / R, (p[1] - Z0) / R)


def fill(polys, shape=(Hn, Wn)):
    im = Image.new('1', shape[::-1]); D = ImageDraw.Draw(im)
    for p in polys: D.polygon([px(q) for q in p], fill=1)
    return np.array(im)


disk = lambda k: np.hypot(*np.mgrid[-k:k + 1, -k:k + 1]) <= k


def big(mask, n):
    lab, c = nd.label(mask); size = nd.sum(mask, lab, range(1, c + 1)); return np.isin(lab, 1 + np.flatnonzero(size >= n))


def dem_at(x, z):
    return nd.map_coordinates(dem, [(np.asarray(z) - Z0) / .5 - .5, (np.asarray(x) - X0) / .5 - .5], order=1, mode='nearest')


# ---- Classes -------------------------------------------------------------------------------------------------
IDS = ('osm_alianza', 'osm_umoja', 'osm_coalition', 'osm_brian_c_malk')
rings = [r for b in meta['B'] if b['id'].startswith(IDS) or 'communication' in b['id'] for r in b['rings']]
building = fill(rings) & ~fill(OPEN)
region = fill([REGION])
flights = fill([f['top'] + f['low'][::-1] for f in FLIGHTS] + [k['ring'] for k in DECKS if k['y'] - k['solid'] > 1])

sm = np.stack([nd.median_filter(rgb[..., i], 5) for i in range(3)], -1); r, g, b = sm[..., 0], sm[..., 1], sm[..., 2]; s = (r + g + b) / 3 + 1
rb = (r - b) / s; gr = (g - (r + b) / 2) / s
planted = (rb > np.interp(s, [70, 95, 130, 160], [.14, .2, .36, .42])) | (gr > np.interp(s, [70, 120], [.06, .085]))
lawn = fill(LAWNS); gravel = fill(GRAVEL)
bed = planted & ~void
bed = nd.binary_opening(nd.binary_closing(bed, disk(5)), disk(4))
bed |= fill(EXTRA_BEDS) | gravel
bed &= region & ~nd.binary_dilation(lawn, disk(5)) & ~nd.binary_dilation(building, disk(2)) & ~nd.binary_dilation(flights, disk(3)) & ~fill(NOT_BEDS)
bed = nd.binary_opening(bed, disk(4)); bed = big(bed, 220)
bed = ~big(~bed, 260)

# ---- Outlines --------------------------------------------------------------------------------------------------


def simplify(p, tol):
    p = np.asarray(p)
    def rec(a, z):
        if z <= a + 1: return []
        u = p[z] - p[a]; n = np.hypot(*u) or 1
        q = p[a + 1:z] - p[a]; e = np.abs(q[:, 0] * u[1] - q[:, 1] * u[0]) / n if n > 1e-6 else np.hypot(*q.T)
        k = int(e.argmax())
        return [] if e[k] <= tol else rec(a, a + 1 + k) + [a + 1 + k] + rec(a + 1 + k, z)
    m = len(p) // 2
    return p[[0] + rec(0, m) + [m] + rec(m, len(p) - 1)]


def outline(mask, tol=.13):
    f = nd.gaussian_filter(mask.astype(float), 1.6)
    out = []
    for line in contourpy.contour_generator(z=f).lines(.5):
        if len(line) < 12: continue
        p = simplify(line * R + [X0 + R / 2, Z0 + R / 2], tol)
        a = .5 * np.sum(p[:-1, 0] * p[1:, 1] - p[1:, 0] * p[:-1, 1])
        if abs(a) > 1.8 and len(p) > 3: out.append((a, p))
    return out


outer, holes = [], []
lab, count = nd.label(bed)
for k in range(1, count + 1):
    piece = lab == k; whole = nd.binary_fill_holes(piece)
    outer += [p for _, p in outline(whole)]
    holes += [p for _, p in outline(whole & ~piece)]   # patios and tree gratings inside a bed
print('beds', len(outer), 'holes', len(holes), 'vertices', sum(map(len, outer)))

# ---- Walls -------------------------------------------------------------------------------------------------------
gx, gz = np.meshgrid(X0 + (np.arange(Wn) + .5) * R, Z0 + (np.arange(Hn) + .5) * R)
rise = h - dem_at(gx, gz)   # above the lidar ground: roofs, canopies and vehicles
on_deck = (gx > -270) & (gx < -205) & (gz > -138) & (gz < -112)
tall = np.where(on_deck, h > 21.6, rise > 3.0) | (rise < -5)
solid = np.where(void, dem_at(gx, gz), np.where(tall, dem_at(gx, gz), h))


def tophat(k):   # at 0.2 m, which is 16 times quicker
    c = solid[::2, ::2]; return np.repeat(np.repeat(c - nd.grey_opening(c, footprint=disk(k // 2)), 2, 0), 2, 1)


# People, vehicles, benches and young trees stand proud of an opening wider than they are.
objects = (tophat(14) > .75) | (bed & (tophat(22) > 1.1))
objects |= ((gx > -150) | ((gz > -88) & (gx > -262)) | ((gx < -237) & (gz < -182))) & (rise > .7) & ~bed
objects = nd.binary_dilation(objects & ~on_deck, disk(3))
flat = np.where(void | building | flights | tall | objects, np.nan, h)


def around(x, z, rad, q):
    j, i = int((z - Z0) / R), int((x - X0) / R); k = int(rad / R)
    s = flat[max(0, j - k):j + k + 1, max(0, i - k):i + k + 1]; s = s[np.isfinite(s)]
    return float(np.percentile(s, q)) if s.size > 3 else np.nan


def across_hand(p, q):
    """Whether a hand-read wall stands between two points (or within 0.3 m of the second)."""
    d = q - p; q = q + d / np.hypot(*d) * .3; d = q - p
    for l in hand:
        a, u = l[:-1], l[1:] - l[:-1]; den = d[0] * u[:, 1] - d[1] * u[:, 0]; den = np.where(np.abs(den) < 1e-9, 1e-9, den); w = a - p
        t, v = (w[:, 0] * u[:, 1] - w[:, 1] * u[:, 0]) / den, (w[:, 0] * d[1] - w[:, 1] * d[0]) / den
        if ((t > 0) & (t < 1) & (v > -.02) & (v < 1.02)).any(): return True
    return False


def section(p, n, inner_q=30, own=False):
    """Ground on both sides of a wall point and the top of what stands on the line."""
    reach = lambda k, o: around(p[0] + n[0] * k * o, p[1] + n[1] * k * o, .15, inner_q) if own or not across_hand(p, p + n * k * o) else np.nan
    side = [np.nanmedian([reach(k, o) for o in (.55, .8, 1.05)]) for k in (-1, 1)]
    return side[0], side[1], around(p[0], p[1], .25, 88)


def resample(line, step):
    out = [line[0]]
    for a, b in zip(line[:-1], line[1:]):
        n = max(1, int(np.ceil(np.hypot(*(b - a)) / step)))
        out += [a + (b - a) * k / n for k in range(1, n + 1)]
    return np.array(out)


def smooth(v, w=2):
    v = np.array(v, float); ok = np.isfinite(v)
    if not ok.any(): return v
    v = np.interp(np.arange(len(v)), np.flatnonzero(ok), v[ok])
    return nd.gaussian_filter1d(nd.median_filter(v, min(5, len(v)) | 1, mode='nearest'), w * .5, mode='nearest')


def profile(line, own=False):
    t = np.gradient(line, axis=0); t /= np.maximum(np.hypot(*t.T), 1e-6)[:, None]; n = np.stack([-t[:, 1], t[:, 0]], 1)
    S = np.array([section(p, q, own=own) for p, q in zip(line, n)])
    for c in (0, 1):  # nothing measured (shade, building): take the lidar ground
        bad = ~np.isfinite(S[:, c]); k = -1 if c == 0 else 1
        if not own: S[bad, c] = S[bad, 1 - c]   # a hand-read wall is in the way: that wall makes the step
        elif bad.all(): S[bad, c] = dem_at(line[bad, 0] + n[bad, 0] * k * .8, line[bad, 1] + n[bad, 1] * k * .8)
    bad = ~np.isfinite(S[:, 2]); S[bad, 2] = np.nanmax(S[bad, :2], axis=1) if bad.any() else 0
    return [smooth(S[:, c]) for c in range(3)]


by_flight = nd.binary_dilation(flights, disk(5))
walls = []; steps = []  # steps: level-change lines used to keep the ground crisp
hand = [np.array(w['line'], float) for w in WALLS]


def near_hand(p, rad=.75):
    for l in hand:
        a, b = l[:-1], l[1:]; u = b - a; t = np.clip(((p - a) * u).sum(1) / (u * u).sum(1), 0, 1)
        if np.hypot(*(p - a - u * t[:, None]).T).min() < rad: return True
    return False


for w, l in zip(WALLS, hand):
    line = resample(l, 1.0); L, Rr, top = profile(line, True)
    if 'left' in w:
        run = lambda q: np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
        at = run(l)[[0, *[int(np.argmin(np.hypot(*(l - p).T))) for p in l[1:]]]]; L, Rr = (np.interp(run(line), at, w[k]) for k in ('left', 'right')); top = np.interp(run(line), at, w['top']) if 'top' in w else np.maximum(L, Rr)
    hi, lo = np.maximum(L, Rr), np.minimum(L, Rr)
    if w['id'] == 'goody_walk_wall': hi = np.maximum(hi, np.interp(line[:, 0], [-269, -212, -208], [20.72, 20.74, 20.75]))
    crest = top if 'top' in w else np.clip(top, hi + .1, hi + .45)
    walls.append(dict(id=w['id'], w=.32, pts=[[*np.round(p, 2), round(float(c), 2), round(float(a), 2), round(float(b_), 2)] for p, c, a, b_ in zip(line, crest, L, Rr)], guard=w['guard']))
    steps.append((line, L, Rr))

for i, ring in enumerate(outer):
    line = resample(ring, .9); L, Rr, top = profile(line)
    # Which side is the bed? Test one point.
    mid = (line[0] + line[1]) / 2; u = line[1] - line[0]; q = mid + np.array([-u[1], u[0]]) / np.hypot(*u) * .4
    j, k = int((q[1] - Z0) / R), int((q[0] - X0) / R); right_is_bed = bed[min(j, Hn - 1), min(k, Wn - 1)]
    inn, out = (Rr, L) if right_is_bed else (L, Rr)
    diff = inn - out; ridge = top - np.maximum(inn, out)
    kind = np.where((np.abs(diff) > STEP) | ((ridge > .22) & (ridge < .75)), 1, 0)
    kind = nd.binary_closing(np.r_[kind, kind, kind], np.ones(3))[len(kind):2 * len(kind)] | 0
    kind = nd.binary_opening(np.r_[kind, kind, kind], np.ones(3))[len(kind):2 * len(kind)]
    skip = np.array([near_hand(p, 1.0) or building[int((p[1] - Z0) / R), int((p[0] - X0) / R)] or by_flight[int((p[1] - Z0) / R), int((p[0] - X0) / R)] for p in line])
    kind &= ~skip
    base = np.maximum(inn, out); crest = np.where(ridge > .22, np.minimum(top, base + .5), base + .14)
    crest = smooth(crest, 2)
    run = []
    def flush():
        global run
        if len(run) > 2:
            guard = float(np.mean([out[q] - inn[q] for q in run])) > .55
            walls.append(dict(id=f'bed_{i}_{run[0]}', w=.22, pts=[[*np.round(line[q], 2), round(float(crest[q]), 2), round(float(L[q]), 2), round(float(Rr[q]), 2)] for q in run], **({'guard': 1} if guard else {})))
            steps.append((line[run], L[run], Rr[run]))
        run = []
    for q in range(len(line)):
        if kind[q]: run.append(q)
        else: flush()
    flush()
print('walls', len(walls), 'points', sum(len(w['pts']) for w in walls), 'metres', round(sum(np.hypot(*np.diff(np.array(w['pts'])[:, :2], axis=0).T).sum() for w in walls)))

# ---- Ground patch ----------------------------------------------------------------------------------------------------
A = np.concatenate([s[0][:-1] for s in steps]); B = np.concatenate([s[0][1:] for s in steps])
SL = np.concatenate([(s[1][:-1] + s[1][1:]) / 2 for s in steps]); SR = np.concatenate([(s[2][:-1] + s[2][1:]) / 2 for s in steps])
keep = np.abs(SL - SR) > .12; A, B, SL, SR = A[keep], B[keep], SL[keep], SR[keep]
UX = B - A; LEN2 = (UX ** 2).sum(1)

bx0, bz0, bx1, bz1 = -281.0, -250.5, -128.5, -23.5
NX, NZ = int((bx1 - bx0) / G) + 1, int((bz1 - bz0) / G) + 1
reach = nd.binary_dilation(region & ~building, disk(9)) | nd.binary_dilation(flights, disk(5))
ground = np.full((NZ, NX), np.nan)
kernel = [(i, j) for i in range(-9, 10, 2) for j in range(-9, 10, 2) if np.hypot(i, j) <= 9.5]
KI = np.array(kernel)
FL = [(np.array(f['top'], float), np.array(f['low'], float), f) for f in FLIGHTS]


def flight_y(x, z):
    """Height of a stair's string line at a point, or None off the stairs."""
    for T, Lw, f in FL:
        for k in range(len(T) - 1):
            q = np.array([T[k], T[k + 1], Lw[k + 1], Lw[k]]); c = q.mean(0); q = c + (q - c) * (1 + .5 / np.maximum(np.hypot(*(q - c).T), .5))[:, None]
            sgn = [(q[(m + 1) % 4] - q[m])[0] * (z - q[m][1]) - (q[(m + 1) % 4] - q[m])[1] * (x - q[m][0]) for m in range(4)]
            if all(v >= 0 for v in sgn) or all(v <= 0 for v in sgn):
                a, b2 = (T[k] + T[k + 1]) / 2, (Lw[k] + Lw[k + 1]) / 2; e = T[k + 1] - T[k]; nrm = np.array([-e[1], e[0]]); 
                den = np.dot(b2 - a, nrm); t = np.clip(np.dot(np.array([x, z]) - a, nrm) / den, 0, 1) if abs(den) > 1e-6 else 0
                return f['y'][0] + (f['y'][1] - f['y'][0]) * t
    return None


stair = np.full((NZ, NX), np.nan)
inside_flight = lambda j, i: flights[j, i]
DECK = [(fill([k['ring']]), k) for k in DECKS]
for zi in range(NZ):
    z = bz0 + zi * G
    for xi in range(NX):
        x = bx0 + xi * G; j, i = int(round((z - Z0) / R)), int(round((x - X0) / R))
        if not (0 <= j < Hn and 0 <= i < Wn) or not reach[j, i]: continue
        # Close to a level change, the low side runs on under the high side's edge.
        p = np.array([x, z]); near = np.abs(A - p).max(1) < 3; low = None
        ai, ui, l2 = A[near], UX[near], LEN2[near]
        t = np.clip(((p - ai) * ui).sum(1) / l2, 0, 1); off = p - ai - ui * t[:, None]; dist = np.hypot(*off.T)
        cross = ui[:, 0] * (p - ai)[:, 1] - ui[:, 1] * (p - ai)[:, 0]   # > 0: on the right-hand (R) side
        fy = flight_y(x, z)
        if fy is not None: stair[zi, xi] = fy - .3
        if inside_flight(j, i): continue
        q = p.copy()
        if len(dist):
            m = int(dist.argmin())
            if dist[m] < .62:
                sl, sr = SL[near][m], SR[near][m]; n = np.array([-ui[m][1], ui[m][0]]) / np.sqrt(l2[m])  # points to R
                ground[zi, xi] = min(sl, sr) if (cross[m] > 0) == (sr >= sl) or dist[m] < .02 else np.nan
                if np.isfinite(ground[zi, xi]): continue
        jj, ii = j + KI[:, 0], i + KI[:, 1]; ok = (jj >= 0) & (jj < Hn) & (ii >= 0) & (ii < Wn); jj, ii = jj[ok], ii[ok]
        v = flat[jj, ii]; pts = np.stack([ii * R + X0, jj * R + Z0], 1); good = np.isfinite(v)
        if len(dist):   # same side of every nearby level change
            for a, uu, ll, c, dd in zip(ai, ui, l2, cross, dist):
                if dd > 1.05: continue
                tt = ((pts - a) * uu).sum(1) / ll; cc = uu[0] * (pts - a)[:, 1] - uu[1] * (pts - a)[:, 0]
                good &= ~((tt > -.3) & (tt < 1.3) & ((cc > 0) != (c > 0))) & ~((tt > -.1) & (tt < 1.1) & (np.abs(cc) / np.sqrt(ll) < .22))
        if good.sum() < 8: continue
        v, pts = v[good], pts[good]; soft = bed[j, i] or lawn[j, i]
        lim = np.percentile(v, 35 if soft else 60); sel = v <= lim + (.05 if soft else .04)
        M = np.c_[pts - p, np.ones(len(pts))]
        plane = None
        for _ in range(3):
            if sel.sum() < 6: break
            plane = np.linalg.lstsq(M[sel].T @ M[sel] + np.eye(3) * .02 * np.array([1, 1, 0]), M[sel].T @ v[sel], rcond=None)[0]
            res = v - M @ plane; sel = np.abs(res) < max(.03, np.percentile(np.abs(res[sel]), 80))
        if plane is not None and np.hypot(plane[0], plane[1]) < .9: ground[zi, xi] = plane[2]
        else: ground[zi, xi] = np.median(v)

# Under a stair the ground stays below the treads, and no higher than beside them.
beside = nd.distance_transform_edt(~np.isfinite(ground), return_distances=False, return_indices=True)
under_stair = np.isfinite(stair) & ~np.isfinite(ground)
ground = np.where(under_stair, np.fmin(stair, ground[tuple(beside)]), ground)

for ring, y, slope in YARDS:
    q = fill([ring])[np.clip(((bz0 + np.arange(NZ) * G - Z0) / R).astype(int), 0, Hn - 1)][:, np.clip(((bx0 + np.arange(NX) * G - X0) / R).astype(int), 0, Wn - 1)]
    ground = np.where(q, y + slope * (bz0 + np.arange(NZ)[:, None] * G + 193), ground)
# The ground meets the first and the last step level with them.
for f in FLIGHTS:
    for (a, b), y, away in (((f['top'][0], f['top'][-1]), f['y'][0], f['low'][0]), ((f['low'][0], f['low'][-1]), f['y'][1], f['top'][0])):
        if len(f['top']) > 2: continue
        a, b = np.array(a), np.array(b); u = (b - a) / np.hypot(*(b - a)); n = np.array([-u[1], u[0]]); n = -n if np.dot(n, np.array(away) - a) > 0 else n
        X, Z = np.meshgrid(bx0 + np.arange(NX) * G - a[0], bz0 + np.arange(NZ) * G - a[1]); s, o = X * u[0] + Z * u[1], X * n[0] + Z * n[1]
        k = np.clip((o - .5) / .9, 0, 1); k = k * k * (3 - 2 * k)
        ground = np.where((s > -.1) & (s < np.hypot(*(b - a)) + .1) & (o > -.02) & (o < 1.4) & (np.abs(ground - y) < .5), y + (ground - y) * k, ground)
# Single nodes that stand out (people, bins, shade) take the height of their neighbours.
step_near = np.zeros_like(ground, bool)
for zi in range(NZ):
    for xi in range(NX):
        p = np.array([bx0 + xi * G, bz0 + zi * G]); m = np.abs(A - p).max(1) < 3
        if m.any():
            t = np.clip(((p - A[m]) * UX[m]).sum(1) / LEN2[m], 0, 1); step_near[zi, xi] = np.hypot(*(p - A[m] - UX[m] * t[:, None]).T).min() < 1.3
middle = nd.generic_filter(ground, np.nanmedian, 5, mode='nearest')
odd = np.isfinite(ground) & ~step_near & ~under_stair & (np.abs(ground - middle) > .09)
ground[odd] = middle[odd]; print('outliers', odd.sum())

known = np.isfinite(ground); gx, gz = np.meshgrid(bx0 + np.arange(NX) * G, bz0 + np.arange(NZ) * G)
base = dem_at(gx, gz)
idx = nd.distance_transform_edt(~known, return_distances=False, return_indices=True)
delta = (ground - base)[tuple(idx)]; delta = np.where(known, ground - base, nd.gaussian_filter(delta, 2))
away = nd.distance_transform_edt(~known) * G
inside = lambda m: m[np.clip(((gz - Z0) / R).astype(int), 0, Hn - 1), np.clip(((gx - X0) / R).astype(int), 0, Wn - 1)]
fade = np.where((inside(region) | inside(flights)) & ~inside(building), 1, np.clip(1 - (away - .5) / 2.5, 0, 1))
delta *= fade
# Under a building the outside ground runs on for a while, so no old lidar bank shows at its walls.
filled = nd.gaussian_filter(ground[tuple(idx)], 1.5)
# (The game stands each building on the ground at its middle, which has to keep its height.)
pin = np.min([np.clip((np.hypot(gx - b['o']['x'], gz - b['o']['z']) - 2) / 4, 0, 1) for b in meta['B']], axis=0)
under = inside(building) & ~known & ~inside(flights)
delta = np.where(under, (filled - base) * pin, delta)
# The walk in front of Goody's Place is one level slab.
wall_z = np.interp(gx, *np.array(next(w['line'] for w in WALLS if w['id'] == 'goody_walk_wall')).T)
slab = (gx > -270) & (gx < -209.3) & (gz > wall_z + .55) & (gz < -112) & (np.abs(base + delta - 20.7) < 2.6) & ~inside(flights)
delta = np.where(slab, np.interp(gx, [-269, -212], [20.70, 20.74]) - base, delta)
goody = np.array(walls[0]['pts']); foot = np.interp(gx, goody[:, 0], goody[:, 3]) + np.where((gx > -230.6) & (gx < -219), .12, .5)
low_side = (gx > -268.5) & (gx < -209.3) & (gz < wall_z + .55) & (gz > wall_z - 1.6) & ~inside(flights)
delta = np.where(low_side, np.minimum(base + delta, foot) - base, delta)
# The scan smears the end of that wall and the side of the grand stair over the ground below them.
side_z = np.interp(gx, [-210.5, -208.8, -203.6, -202.5], [-120.9, -119.9, -117.1, -116.6])
smear = (gx > -210.5) & (gx < -202.5) & (gz < side_z + .9) & (gz > side_z - 3)
delta = np.where(smear, np.minimum(base + delta, 14.45) - base, delta)
print('ground nodes', known.sum(), 'of', known.size, 'delta p5/p50/p95', np.percentile(delta[known], [5, 50, 95]).round(2), 'extremes', delta.min().round(2), delta.max().round(2))
cm = np.round(delta * 100).astype(np.int16)
diff = np.diff(cm, axis=1, prepend=0).astype('<i2')
packed = base64.b64encode(zlib.compress(diff.tobytes(), 9)).decode()
print('packed', len(packed))

# ---- Trees seen in the scan ---------------------------------------------------------------------------------------------
cover = np.where(void | building, 0, rise)
lab, c = nd.label(nd.binary_opening((cover > 1.3) & bed, disk(2))); trees = []
for k, sl in enumerate(nd.find_objects(lab), 1):
    m = lab[sl] == k; w = max(m.shape) * R
    if m.sum() < 25 or w > 6.5: continue
    cz, cx = nd.center_of_mass(m); top = float(np.nanpercentile(cover[sl][m], 97))
    x, z = X0 + (sl[1].start + cx + .5) * R, Z0 + (sl[0].start + cz + .5) * R
    if top < 9 and not near_hand(np.array([x, z]), 1.2): trees.append([round(x, 1), round(z, 1), round(top, 1), round(w, 1)])
print('trees', len(trees))

xz = lambda p: [[round(float(a), 2), round(float(b2), 2)] for a, b2 in p]
site = dict(
    source='Site scan, fall 2025; written by map-agents/areas/marshall/trace/site/build_site.py',
    ground=dict(x0=bx0, z0=bz0, step=G, nx=NX, nz=NZ, data=packed),
    region=PAVED, aprons=APRONS, open=OPEN, beds=[dict(kind='gravel' if gravel[int((np.mean(p[:, 1]) - Z0) / R), int((np.mean(p[:, 0]) - X0) / R)] and len(p) < 25 else 'bed', ring=xz(p[:-1])) for p in outer],
    patios=[xz(p[:-1]) for p in holes], gravel=GRAVEL, lawns=LAWNS, walls=walls, flights=FLIGHTS, decks=DECKS, trees=trees)
out = os.path.join(ROOT, 'src/world/marshallSite.json')
with open(out, 'w') as f:
    f.write('{\n' + ',\n'.join(f'"{k}": ' + ('[\n' + ',\n'.join(json.dumps(e, separators=(",", ":")) for e in v) + '\n]' if isinstance(v, list) else json.dumps(v, separators=(',', ':'))) for k, v in site.items()) + '\n}\n')
print(out, os.path.getsize(out))

if len(sys.argv) > 3:
    k = 9; x0, z0, x1, z1 = -283, -250, -128, -38
    im = Image.fromarray(d['rgb'][int((z0 - Z0) / R):int((z1 - Z0) / R), int((x0 - X0) / R):int((x1 - X0) / R)]).resize(((x1 - x0) * k, (z1 - z0) * k)); D = ImageDraw.Draw(im); f = lambda p: ((p[0] - x0) * k, (p[1] - z0) * k)
    for p in outer: D.line([f(q) for q in p], fill=(255, 220, 0), width=2)
    for p in holes: D.line([f(q) for q in p], fill=(0, 255, 255), width=2)
    for p in LAWNS: D.line([f(q) for q in p + p[:1]], fill=(0, 255, 0), width=2)
    for w in walls: D.line([f(q) for q in w['pts']], fill=(255, 0, 255) if w.get('guard') else (255, 60, 0), width=4)
    for fl in FLIGHTS: D.polygon([f(q) for q in fl['top'] + fl['low'][::-1]], outline=(0, 120, 255))
    for kk in DECKS: D.polygon([f(q) for q in kk['ring']], outline=(120, 255, 255))
    for t in trees: D.ellipse([*f((t[0] - .6, t[1] - .6)), *f((t[0] + .6, t[1] + .6))], outline=(255, 255, 255), width=2)
    D.line([f(q) for q in REGION + REGION[:1]], fill=(0, 0, 255), width=2)
    im.save(sys.argv[3]); np.savez_compressed(sys.argv[3] + '.npz', ground=base + delta, base=base, x0=bx0, z0=bz0)
