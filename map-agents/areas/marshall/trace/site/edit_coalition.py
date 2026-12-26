#!/usr/bin/env python3
"""Fits the Coalition survey mesh to the as-built ground: the walk in front of Goody's Place and the terrace stair.

usage: edit_coalition.py <original.glb>      (git show 9a8c9f2:public/building-meshes/osm_coalition_1274990080-c4e4b9e433269e95.glb)
The original was drawn from a footprint that covers the raised walk (y 20.7) and the stair up to the roof terrace.
Writes a new hashed GLB, drops the old one and updates this building's colliders in index.json. Run once on the original.
"""
import hashlib, json, math, os, struct, subprocess, sys
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../../..'))
MESHES = os.path.join(ROOT, 'public/building-meshes'); ID = 'osm_coalition_1274990080'
OX, OZ, OY = (-117.23998 + 117.23765) * 93480, -(32.882003 - 32.88116) * 110900, 14.63   # model origin in the world
DECK, SOFFIT, TERRACE = 6.08, 10.6, 12.19   # local heights of the walk, the storey that overhangs it and the roof terrace
FACE = .6                              # depth of the facade relief kept in front of a moved wall

# ---- GLB in and out ----------------------------------------------------------------------------------------------
raw = open(sys.argv[1], 'rb').read(); size = struct.unpack('<I', raw[12:16])[0]
gltf = json.loads(raw[20:20 + size]); blob = raw[28 + size:]
TYPES = {5126: np.float32, 5123: np.uint16, 5125: np.uint32}; WIDTH = dict(VEC3=3, VEC2=2, SCALAR=1)


def accessor(i):
    a = gltf['accessors'][i]; v = gltf['bufferViews'][a['bufferView']]; n = WIDTH[a['type']]
    return np.frombuffer(blob, TYPES[a['componentType']], a['count'] * n, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, n)


# Triangle soups per primitive: (triangles, 3 corners, x y z nx ny nz u v), positions in world x, z and local y.
soups = {}
for m, mesh in enumerate(gltf['meshes']):
    for p, prim in enumerate(mesh['primitives']):
        at = prim['attributes']; v = np.hstack([accessor(at[k]) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0')]).astype(float)
        soups[m, p] = v[accessor(prim['indices']).ravel()].reshape(-1, 3, 8)
names = [m['name'] for m in gltf['meshes']] if 'name' in gltf['meshes'][0] else None
node_of = {n['mesh']: n for n in gltf['nodes'] if 'mesh' in n}
name = lambda m: node_of[m]['name']
MATS = {m['name']: i for i, m in enumerate(gltf['materials'])}
turned = {m for m, n in node_of.items() if 'rotation' in n}   # the two signs
for (m, p), t in soups.items():
    if m not in turned: t[..., 0] += OX; t[..., 2] += OZ


def clip(poly, n, d):
    """Part of a polygon with n.p <= d."""
    out = []; s = [float(np.dot(n, q[:3]) - d) for q in poly]
    for i, q in enumerate(poly):
        r, a, b = poly[(i + 1) % len(poly)], s[i], s[(i + 1) % len(poly)]
        if a <= 0: out.append(q)
        if (a < 0 < b) or (b < 0 < a): out.append(q + (r - q) * (a / (a - b)))
    return out


def split(soup, planes, keep_inside):
    """Cuts triangles by a convex prism (n, d); returns the parts outside it, and the parts inside when asked."""
    lo, hi = soup[..., :3].min(1), soup[..., :3].max(1); hit = np.ones(len(soup), bool)
    for n, d in planes: hit &= np.where(np.array(n) > 0, lo, hi) @ np.array(n) < d
    outside, inside = [soup[~hit]], []
    for t in soup[hit]:
        rest = list(t)
        for n, d in planes:
            n = np.array(n, float); off = clip(rest, -n, -d)
            outside += [np.array([[off[0], off[i], off[i + 1]]]) for i in range(1, len(off) - 1)]
            rest = clip(rest, n, d)
            if len(rest) < 3: break
        inside += [np.array([[rest[0], rest[i], rest[i + 1]]]) for i in range(1, len(rest) - 1)]
    out = np.concatenate(outside)
    return (out, np.concatenate(inside) if inside else soup[:0]) if keep_inside else out


box = lambda x0, y0, z0, x1, y1, z1: [((-1, 0, 0), -x0), ((1, 0, 0), x1), ((0, -1, 0), -y0), ((0, 1, 0), y1), ((0, 0, -1), -z0), ((0, 0, 1), z1)]

# ---- North walls drawn back to the building line ----------------------------------------------------------------------
line = lambda a, b: (lambda x: a[1] + (x - a[0]) * (b[1] - a[1]) / (b[0] - a[0]))
JUTS = [  # x range, drawn front, built front at walk level and above
    (-257.0, -239.4, line((-252.1, -131.15), (-240.5, -127.25)), lambda x: np.full_like(np.asarray(x, float), -126.45)),
    (-235.35, -220.6, line((-234.1, -125.5), (-221.2, -123.25)), line((-235.0, -121.25), (-222.0, -118.95))),
]


RECESS = 2.0   # the shop front stands back under the storey above (HMC photo N159)
LOW, WALK, HIGH = range(3)


def draw_back(x, z, band):
    """New z of points. Below the walk the wall only steps behind the retaining wall."""
    z = z.copy()
    for x0, x1, front, built in JUTS:
        f, to = front(x), front(x) + .95 if band == LOW else built(x) + (RECESS if band == WALK and x0 < -250 else 0)
        move = (x > x0) & (x < x1) & (z < to + FACE)
        z[move] = np.minimum(z + to - f, to + FACE)[move]
    return z


is_shop = lambda m: name(m).endswith('entries and fixtures')
shop_lift = DECK + .06
for (m, p), t in list(soups.items()):
    if m in turned: continue
    if is_shop(m):   # Goody's front was modelled at plaza level; it stands on the walk
        mine = (t[..., 2].mean(1) < -126) & (t[..., 0].mean(1) < -238)
        t[mine, :, 1] += shop_lift
        for band in (WALK, HIGH):
            some = mine & ((t[..., 1].mean(1) < SOFFIT) == (band == WALK)); q = t[some]; q[..., 2] = draw_back(q[..., 0], q[..., 2], band); t[some] = q
        continue
    up, down = split(t, [((0, 1, 0), DECK)], True)
    top, walk = split(up, [((0, 1, 0), SOFFIT)], True)
    for part, band in ((down, LOW), (walk, WALK), (top, HIGH)): part[..., 2] = draw_back(part[..., 0], part[..., 2], band)
    soups[m, p] = np.concatenate([top, walk, down])

# ---- What the stair, the terrace drum and the shop front replace -----------------------------------------------------------
WEST_WING = 'measured walls and roof'
CUTS = [  # name filter, prism
    ('', box(-277, -9, -129, -262.7, 40, -115.3)),                                  # stair and drum
    ('roof equipment', box(-274.8, 12, -116, -271.8, 14, -113.9)),                  # guard where the stair arrives
    ('roof equipment', box(-277.2, 12, -65.4, -272.6, 14, -61)),                    # and at the south stair
    ('roof equipment', box(-273.5, 12, -114.2, -272.4, 14, -102.2)),                # old edge of the terrace over the shop
    (WEST_WING, box(-249.8, DECK, -125.6, -240.9, SOFFIT, -123.9)),                 # facade behind the shop front
    (WEST_WING, box(-249.8, SOFFIT, -127.6, -240.9, 14.3, -125.9)),                 # and behind its sign
    (WEST_WING, box(-273.6, DECK - .3, -113.9, -272.7, TERRACE - .2, -102.5)),      # Goody's Marketplace on Ridge Walk
]
# A stub of wall that closes the passage under the south-east deck.
STUB = [((.888, 0, .46), -171.05), ((-.888, 0, -.46), 171.7), ((.46, 0, -.888), -8.92), ((-.46, 0, .888), 12.4), ((0, 1, 0), 8.3), ((0, -1, 0), 9)]
CUTS.append((WEST_WING, STUB)); CUTS.append(('entries', STUB))
in_stub = lambda p: all(n[0] * p[0] + n[2] * p[1] <= d for n, d in STUB[:4])
for (m, p), t in list(soups.items()):
    if m in turned: continue
    for word, planes in CUTS:
        if word in name(m) and not (is_shop(m) and word == ''): t = split(t, planes, False)
    if name(m).startswith('7485B_0') and 'equipment' in name(m):   # plant boxes stood on the terrace walk
        if gltf['meshes'][m]['primitives'][p]['material'] != MATS['Roof parapet cap']: t = t[:0]
    soups[m, p] = t

# ---- New parts --------------------------------------------------------------------------------------------------------------
parts = {}


def face(material, pts, toward):
    pts = np.array(pts, float); n = np.cross(pts[1] - pts[0], pts[2] - pts[0]); n /= np.linalg.norm(n)
    if np.dot(n, np.array(toward) - pts[0]) < 0: pts, n = pts[::-1], -n
    v = np.hstack([pts, np.tile(n, (len(pts), 1)), pts[:, [0, 1]] * .25])
    parts.setdefault(material, []).extend(np.array([v[0], v[i], v[i + 1]]) for i in range(1, len(v) - 1))


def prism(material, ring, y0, y1, top=None):
    c = np.mean(ring, 0)
    for a, b in zip(ring, ring[1:] + ring[:1]):
        m = (np.array(a) + b) / 2; n = np.array([b[1] - a[1], a[0] - b[0]]); n = n if np.dot(n, m - c) > 0 else -n
        face(material, [(*a[:1], y0, a[1]), (b[0], y0, b[1]), (b[0], y1, b[1]), (a[0], y1, a[1])], (m[0] + n[0] * 99, (y0 + y1) / 2, m[1] + n[1] * 99))
    face(top or material, [(x, y1, z) for x, z in ring], (c[0], 999, c[1])); face(material, [(x, y0, z) for x, z in ring], (c[0], -999, c[1]))


def block(material, x0, y0, z0, x1, y1, z1): prism(material, [(x0, z0), (x1, z0), (x1, z1), (x0, z1)], y0, y1)


arc = [(-269.3 - 2.6 * math.cos(a), -121.5 - 2.6 * math.sin(a)) for a in np.linspace(0, math.pi / 2, 9)]
DRUM = [(-271.9, -115.25), *arc, (-262.65, -124.1), (-262.65, -115.25)]
prism('Board-formed concrete', DRUM, DECK - .8, TERRACE, 'Sand roof membrane')
for k in range(1, 5):   # pour lines
    y = DECK + k * 1.2; prism('Rammed earth strata', [(x + (.012 if x > -267 else -.012), z - .012) for x, z in DRUM], y, y + .035)
face('Board-formed concrete', [(-274.05, DECK - .8, -115.28), (-271.9, DECK - .8, -115.28), (-271.9, TERRACE, -115.28), (-274.05, TERRACE, -115.28)], (-273, 8, -200))

# Guard round the drum, like the one along the rest of the terrace.
rail = [(-271.85, -115.8), *[(x * .98 + -269.3 * .02, z * .98 - 121.5 * .02) for x, z in arc], (-262.7, -124.0), (-254.0, -124.3)]
GUARD = 'Roof parapet cap'
index_before = json.loads(subprocess.check_output(['git', 'show', '9a8c9f2:public/building-meshes/index.json'], cwd=ROOT))
source = next(b for b in index_before['buildings'] if b['id'] == ID)['colliders']
TOWER = np.array([[-254.0, -124.3], [-270.9, -88.5], [-255.2, -80.0]])
on_tower = lambda p: min(np.hypot(*(p - (a + (b - a) * np.clip(np.dot(p - a, b - a) / np.dot(b - a, b - a), 0, 1)))) for a, b in zip(TOWER[:-1], TOWER[1:])) < .4


def ends_of(q):
    c, s = math.cos(q['rotY']) * q['halfW'], math.sin(q['rotY']) * q['halfW']
    return np.array([[q['cx'] + OX - c, q['cz'] + OZ + s], [q['cx'] + OX + c, q['cz'] + OZ - s]])


in_drum = lambda e: (e[:, 0] < -262.9).all() and e[:, 1].mean() < -115.4 and e[:, 1].max() < -114.5
terrace_edge = [ends_of(q) for q in source if '7485B_0' in q['id'] and not in_drum(ends_of(q))]
guards = []   # along the open edge of the terrace, but not where the stairs arrive
for a, b in terrace_edge:
    if on_tower((a + b) / 2): continue
    n = max(1, round(np.hypot(*(b - a)))); keep = [not (p[1] < -114.0 or (p[0] < -272.6 and -65.4 < p[1] < -61.0)) for p in (a + (b - a) * (i + .5) / n for i in range(n))]
    i = 0
    while i < n:
        j = i
        while j < n and keep[j]: j += 1
        if j > i: guards.append((a + (b - a) * i / n, a + (b - a) * j / n))
        i = j + 1
over_shop = lambda g: abs(g[0][0] + 272.97) < .4 and abs(g[1][0] + 272.97) < .4 and -115 < min(g[0][1], g[1][1]) and max(g[0][1], g[1][1]) < -101
guards = [g for g in guards if not over_shop(g)] + [(np.array(a), np.array(b)) for a, b in (((-274.15, -113.9), (-274.15, -102.55)), ((-274.15, -102.55), (-272.9, -102.35)))]
for a, b in [*zip(rail[:-1], rail[1:]), *[g for g in guards if min(g[0][0], g[1][0]) < -270]]:
    a, b = np.array(a), np.array(b); run = np.hypot(*(b - a)); u = (b - a) / run; n = np.array([-u[1], u[0]])
    bar = lambda s0, s1, y0, y1, w: prism(GUARD, [tuple(a + u * s + n * k * w / 2) for s, k in ((s0, -1), (s1, -1), (s1, 1), (s0, 1))], y0, y1)
    bar(-.02, run + .02, TERRACE + 1.05, TERRACE + 1.1, .05); bar(0, run, TERRACE + .08, TERRACE + .11, .03)
    for k in range(int(run / .125) + 1): bar(k * .125, k * .125 + .014, TERRACE + .1, TERRACE + 1.06, .014)

# Goody's Marketplace: glass under a dark ribbed band, facing Ridge Walk.
z0, z1, wall, front = -113.9, -102.5, -272.75, -273.15; g0, g1 = DECK + .06, DECK + 3.15
block('Black window cassette', wall, DECK - .3, z0, wall + .3, TERRACE - .2, z1)
block('Glazed amenity entrance', front - .02, g0, z0 + .1, front + .02, g1, z1 - .1)
block('Shopfront dark ribbed metal', -274.25, g1, z0, wall, TERRACE - .12, z1)
prism('Aluminum window frame', [(-274.3, z0), (-271.9, z0), (-271.9, z1), (-274.3, z1)], TERRACE - .12, TERRACE - .004, 'Sand roof membrane')
block('Shopfront dark ribbed metal', -275.6, DECK + 3.6, z0 - .4, -274.25, DECK + 3.8, z1)   # canopy over the pavement
for k in range(1, 38): block('Aluminum window frame', -274.275, g1 + .02, z0 + k * .3 - .012, -274.25, TERRACE - .1, z0 + k * .3 + .012)
bays = [z0 + .1, -111.6, -109.3, -108.3, -107.3, -105.0, z1 - .1]
for z in bays: block('Aluminum window frame', front - .07, g0, z - .035, front + .05, g1, z + .035)
for y in (g0 + .02, g0 + 2.35): block('Aluminum window frame', front - .06, y, z0 + .1, front + .05, y + .06, z1 - .1)
for z in (-108.42, -108.18): block('Entry fixtures and signage', front - .13, g0 + .9, z - .015, front - .1, g0 + 1.4, z + .015)
for a, b in ((bays[0], bays[2]), (bays[4], bays[6])): block('Shopfront mint graphic', front - .035, g0 + .08, a + .04, front - .02, g0 + .62, b - .04)


def disc(material, z, y, r, out, r2=None):
    face(material, [(front - out, y + (r2 or r) * math.sin(a), z + r * math.cos(a)) for a in np.linspace(0, 2 * math.pi, 25)[:-1]], (-400, y, z))


disc('Shopfront mint graphic', -112.7, g0 + 1.7, .75, .03); disc('Shopfront cream graphic', -110.6, g0 + 1.3, .62, .034)
disc('Shopfront cream graphic', -106.0, g0 + 1.75, .5, .03); disc('Shopfront berry graphic', -104.1, g0 + 1.35, .6, .034); disc('Shopfront mint graphic', -103.2, g0 + 1.9, .45, .03)
block('Shopfront dark ribbed metal', -249.8, DECK - .2, -124.35, -240.9, SOFFIT, -124.0)   # backing of the front on the walk
block('Shopfront dark ribbed metal', -249.8, SOFFIT, -126.35, -240.9, 14.3, -126.0)
prism('Black window cassette', [(-253.4, -126.4), (-240.05, -126.3), (-240.7, -123.4), (-255.0, -123.4)], SOFFIT - .1, SOFFIT)

# Signs: the drawn one moves up to the walk, a copy goes to the Ridge Walk front.
sign = next(n for n in gltf['nodes'] if n['name'].startswith('Goody'))
x, y, z = sign['translation']; wz = draw_back(np.array([x + OX]), np.array([z + OZ]), HIGH)[0]
sign['translation'] = [x, y + shop_lift, float(wz - OZ)]
qx, qy, qz, qw = sign['rotation']; turn = (math.radians(90) + math.atan2(3.9, 11.6)); s, c = math.sin(turn / 2), math.cos(turn / 2)
west = dict(sign, name='Goody’s Marketplace, Ridge Walk', rotation=[c * qx + s * qz, c * qy + s * qw, c * qz - s * qx, c * qw - s * qy], translation=[-274.3 - OX, DECK + 4.5, -108.2 - OZ])
west['scale'] = [1.9 * v for v in sign.get('scale', [1, 1, 1])]
gltf['nodes'].append(west); gltf['scenes'][0]['nodes'].append(len(gltf['nodes']) - 1)

# ---- Write ---------------------------------------------------------------------------------------------------------------------
out = bytearray(); views, accessors = [], []


def put(array, kind, target):
    while len(out) % 4: out.append(0)
    views.append(dict(buffer=0, byteLength=array.nbytes, byteOffset=len(out), target=target)); out.extend(array.tobytes())
    a = dict(bufferView=len(views) - 1, componentType=5125 if kind == 'SCALAR' else 5126, count=len(array), type=kind)
    if kind == 'VEC3': a.update(min=array.min(0).tolist(), max=array.max(0).tolist())
    accessors.append(a); return len(accessors) - 1


def primitive(soup, material, shift):
    v = soup.reshape(-1, 8).copy()
    if shift: v[:, 0] -= OX; v[:, 2] -= OZ
    v, index = np.unique(np.round(v, 5).astype(np.float32), axis=0, return_inverse=True)
    pos, nor, uv = (np.ascontiguousarray(v[:, a:b]) for a, b in ((0, 3), (3, 6), (6, 8)))
    return dict(attributes=dict(POSITION=put(pos, 'VEC3', 34962), NORMAL=put(nor, 'VEC3', 34962), TEXCOORD_0=put(uv, 'VEC2', 34962)), indices=put(index.ravel().astype(np.uint32), 'SCALAR', 34963), material=material)


for m, mesh in enumerate(gltf['meshes']):
    kept = []
    for p, prim in enumerate(mesh['primitives']):
        t = soups[m, p]; e = t[:, :, :3]; area = np.linalg.norm(np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]), axis=1)
        if (area > 1e-6).any(): kept.append(primitive(t[area > 1e-6], prim['material'], m not in turned))
    mesh['primitives'] = kept
gltf['meshes'].append(dict(name='goodys_terrace', primitives=[primitive(np.array(v), MATS[k], True) for k, v in parts.items()]))
gltf['nodes'].append(dict(mesh=len(gltf['meshes']) - 1, name='Goody’s terrace and shop front')); gltf['scenes'][0]['nodes'].append(len(gltf['nodes']) - 1)
while len(out) % 4: out.append(0)
gltf.update(accessors=accessors, bufferViews=views, buffers=[dict(byteLength=len(out))])
text = json.dumps(gltf, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
glb = struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(out)) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out)
file = f'{ID}-{hashlib.sha256(glb).hexdigest()[:16]}.glb'

# ---- Colliders --------------------------------------------------------------------------------------------------------------------
boxes = []


def wall(tag, a, b, y0, y1, half=.15, top=False):
    run = math.hypot(b[0] - a[0], b[1] - a[1])
    if run > .12 and y1 - y0 > .05:
        boxes.append(dict(id=f'{ID}_mesh_{tag}', cx=(a[0] + b[0]) / 2 - OX, cy=(y0 + y1) / 2, cz=(a[1] + b[1]) / 2 - OZ, halfW=run / 2, halfH=(y1 - y0) / 2, halfD=half, rotY=math.atan2(-(b[1] - a[1]), b[0] - a[0]), walkableTop=top))


for q in source:
    tag = q['id'].split('_mesh_')[1]; y0, y1 = q['cy'] - q['halfH'], q['cy'] + q['halfH']; ends = ends_of(q)
    if in_drum(ends): continue    # stair and drum
    clear = [t for t in np.linspace(0, 1, 41) if y0 > 6 or not in_stub(ends[0] + (ends[1] - ends[0]) * t)]
    if len(clear) < 41:
        if len(clear) > 2: wall(tag, *(ends[0] + (ends[1] - ends[0]) * t for t in (clear[0], clear[-1])), y0, y1)
        continue
    moved = {}
    for band in (LOW, WALK, HIGH): moved[band] = np.c_[ends[:, 0], draw_back(ends[:, 0], ends[:, 1], band)]
    if tag in ('7485A_0_29', '7485A_0_30'): q = dict(q, halfD=.05)   # the terrace walk is narrow at the tower's corner
    if all(np.allclose(ends, e) for e in moved.values()): boxes.append(q)
    else:
        wall(tag + '_low', *moved[LOW], y0, min(y1, DECK - .4)); wall(tag + '_walk', *moved[WALK], max(y0, DECK), min(y1, SOFFIT)); wall(tag, *moved[HIGH], max(y0, SOFFIT), y1)
for k, (a, b) in enumerate(zip(DRUM, DRUM[1:] + DRUM[:1])): wall(f'drum_{k}', a, b, DECK - .8, TERRACE)
wall('stair_head', (-274.05, -115.2), (-271.9, -115.2), DECK - .8, TERRACE)
wall('shop_roof', (-273.55, z0 - .1), (-273.55, z1), TERRACE - .3, TERRACE, .72, True)
wall('shop_band', (-273.6, z0), (-273.6, z1), g1, TERRACE - .35, .6)
for k, (a, b) in enumerate(zip(rail[:-1], rail[1:])): wall(f'drum_guard_{k}', a, b, TERRACE, TERRACE + 1.1, .05)

# The terrace itself, in strips, and its guard. The tower side is closed by the tower's own walls.
# (It gives way a little at the tower's corner, where the scan shows 2.3 m of walk and the model less than one.)
out = lambda p: (p[0] - (.25 if -93 < p[1] < -85 else 0), p[1])
for k, (a, b) in enumerate(guards): wall(f'terrace_guard_{k}', out(a), out(b), TERRACE, TERRACE + 1.15, .05)
def strips(segments, z0, z1, tag, step=1.5, west=None):
    count = math.ceil((z1 - z0) / step); d = (z1 - z0) / count
    for k in range(count):
        z, xs = z0 + k * d, []
        for a, b in segments:
            lo, hi = max(z, min(a[1], b[1])), min(z + d, max(a[1], b[1]))
            if hi - lo > 1e-6 and abs(b[1] - a[1]) > 1e-6: xs += [a[0] + (b[0] - a[0]) * (v - a[1]) / (b[1] - a[1]) for v in (lo, hi)]
        if west: xs = [max(x, west(z + d)) for x in xs]
        if xs: wall(f'{tag}_{k}', (min(xs), z + d / 2), (max(xs), z + d / 2), TERRACE - .3, TERRACE, d / 2 + .01, True)


strips([np.array([DRUM[i], DRUM[(i + 1) % len(DRUM)]]) for i in range(len(DRUM))], -124.1, -115.3, 'drum_top')
strips([np.array(e) for e in (((-262.65, -115.25), (-262.65, -124.1)), ((-253.95, -124.3), (-258.35, -115.25)))], -124.1, -115.25, 'tower_side')
strips([np.array([out(p) for p in e]) for e in terrace_edge], -115.25, -64.0, 'terrace')
strips(terrace_edge, -64.0, -59.4, 'terrace_south', .4, line((-62.95, -273.6), (-60.45, -269.4)))   # beside the south stair, not over it

index = json.load(open(os.path.join(MESHES, 'index.json'))); entry = next(b for b in index['buildings'] if b['id'] == ID)
if entry['file'] != file and os.path.exists(os.path.join(MESHES, entry['file'])): os.remove(os.path.join(MESHES, entry['file']))
entry.update(file=file, colliders=boxes)
open(os.path.join(MESHES, file), 'wb').write(glb)
open(os.path.join(MESHES, 'index.json'), 'w').write(json.dumps(index, indent=2, ensure_ascii=False) + '\n')
print(file, len(glb), 'colliders', len(source), '->', len(boxes))
