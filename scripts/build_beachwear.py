#!/usr/bin/env python3
"""Builds the beach outfits: bare feet and legs, a bare chest for men, swimming trunks, rash guards and swimsuits.

Takes the same CC0 MakeHuman data as build_people.py and leaves the other people files alone.

  python3 scripts/build_beachwear.py --data <makehuman/data> --packs <packs> --meshopt node_modules/meshoptimizer

MakeHuman bodies all share one topology, so everything but the vertex positions is stored once. Rash guards and
swimsuits are the body's own surface, cut along lines and lifted a few millimetres. Only the distance to each line is
stored. The head and hands stay in people.bin.gz. src/game/people/beachwear.ts cuts the body and joins the two. Run this again after changing a body in people/cast.py.
"""
import argparse
import gzip
import json
import os
import struct
import subprocess
import sys
import tempfile

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_people import ROOT, Builder  # noqa: E402
from cast import ROWS  # noqa: E402
from makehuman import BONE_INDEX, BONES, DM, normals  # noqa: E402

# Triangles of the bare body and the trunks up close, then the share kept at each further level with the error in metres.
BODY, TRUNKS = 5200, 900
LEVELS = [(0.42, 0.006), (0.2, 0.014), (0.08, 0.035)]
# Hem of the longest trunks between the hip (0) and the knee (1).
HEM = 0.76
STEP = 0.0003  # metres per unit of a stored position
LINE = 0.001  # metres per unit of the distance to a cutting line


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def outline(points, polygon):
    """Signed distance to a closed polygon, positive inside."""
    poly = np.array(polygon, float)
    a, b = poly, np.roll(poly, -1, 0)
    e, w = b - a, points[:, None] - a[None]
    t = np.clip((w * e).sum(-1) / (e * e).sum(-1), 0, 1)
    gap = np.sqrt(((w - e * t[..., None]) ** 2).sum(-1)).min(1)
    y = points[:, None, 1]
    cross = (a[:, 1] > y) != (b[:, 1] > y)
    x = a[:, 0] + (y - a[:, 1]) / np.where(e[:, 1] == 0, 1e-9, e[:, 1]) * e[:, 0]
    return np.where((cross & (points[:, None, 0] < x)).sum(1) % 2 == 1, gap, -gap)


def tidy(pairs, vt, lists, p):
    """Drops unused corners and numbers the rest along a walk over the surface, so that neighbours pack well."""
    used, flat = np.unique(np.concatenate(lists), return_inverse=True)
    pairs = pairs[used]
    ids = np.unique(pairs[:, 0])
    left, order, here = np.ones(len(ids), bool), [], int(p[ids][:, 1].argmax())
    for _ in ids:
        order.append(here)
        left[here] = False
        here = int(np.where(left, ((p[ids] - p[ids[here]]) ** 2).sum(1), 1e9).argmin())
    ids = ids[order]
    place = np.zeros(ids.max() + 1, int)
    place[ids] = np.arange(len(ids))
    at = place[pairs[:, 0]]
    walk = np.argsort(at, kind='stable')
    rank = np.argsort(walk)
    out = []
    for x in np.split(rank[flat.reshape(-1)], np.cumsum([x.size for x in lists])[:-1]):
        t = x.reshape(-1, 3)
        first = t.argmin(1)[:, None]
        t = np.take_along_axis(t, (first + np.arange(3)) % 3, 1)
        out.append(t[np.lexsort((t[:, 1], t[:, 0]))])
    return ids, at[walk], vt[pairs[walk][:, 1]], out


class Reference:
    """The average body of one sex, on which the cutting lines are drawn. Lengths are decimetres."""

    def __init__(self, builder, sex):
        mh = builder.mh
        self.v, self.w = builder.reference[sex], mh.weights
        self.at = {b[0]: mh.joint(self.v, b[2]) for b in BONES}

    def arm(self, w):
        return w[:, [BONE_INDEX[n + s] for n in ('upperArm', 'forearm', 'hand', 'fingers', 'fingerTips', 'thumb') for s in 'LR']].sum(1)

    def sleeve(self, p, w, end):
        """Positive on the trunk and on the arm down to `end`, as a share of the upper arm."""
        mirrored = np.abs(p[:, :1]) * [[1, 0, 0]] + p * [0, 1, 1]
        axis = self.at['forearmL'] - self.at['upperArmL']
        along = (mirrored - self.at['upperArmL']) @ axis / (axis @ axis)
        k = smooth(0.2, 0.6, self.arm(w))
        return ((end - along) * k + (1 - k)) * np.linalg.norm(axis)

    def leg(self, p):
        """Share of the way from hip to knee."""
        a, b = self.at['thighL'][1], self.at['calfL'][1]
        return (a - p[:, 1]) / (a - b)

    def lines(self):
        return [self.rash_guard, self.swimsuit, self.armhole]

    def off_arm(self, p, w, field):
        """Leaves out the arm, whose inner side lies beside the trunk in the flat outlines."""
        return np.where((self.arm(w) > 0.6) & (p[:, 1] < self.at['upperArmL'][1] - 0.8), np.minimum(field, -0.3), field)

    def armhole(self, p, w):
        s, k = self.at['upperArmL'], self.at['upperArmL'][0] / 1.56
        line = [(-9, 3), (-0.42, 3), (-0.40, 0.6), (-0.30, 0.0), (-0.12, -0.55), (0.25, -0.95), (3, -1.1), (3, -9), (-9, -9)]
        flat = np.stack([np.abs(p[:, 0]), p[:, 1]], 1)
        return self.off_arm(p, w, outline(flat, [(s[0] + x * k, s[1] + y * k) for x, y in line]))

    def rash_guard(self, p, w):
        neck = self.at['neck']
        collar = neck[1] - 0.06 - (p[:, 2] - neck[2]) * 0.42 - p[:, 1]
        return np.minimum(np.minimum(self.sleeve(p, w, 0.62), collar), (0.3 - self.leg(p)) * 3)

    def swimsuit(self, p, w):
        """A sports one-piece: high scoop, broad straps and a low leg."""
        flat = np.stack([np.abs(p[:, 0]), p[:, 1]], 1)
        side = [(0.60, 4.55), (0.62, 5.7), (1.14, 5.7), (1.16, 4.7), (1.30, 4.0), (1.62, 3.5), (3.0, 3.3), (3.0, 0.0), (1.75, -0.05)]
        front = outline(flat, [(-1, 3.95), (0.0, 3.95), (0.35, 4.08)] + side + [(0.95, -0.45), (0.3, -0.72), (-1, -0.72)])
        back = outline(flat, [(-1, 3.6), (0.0, 3.6), (0.4, 3.85)] + side + [(1.45, -0.5), (0.8, -0.82), (-1, -0.9)])
        k = smooth(-0.35, 0.25, p[:, 2])
        trunk = back * (1 - k) + front * k
        return self.off_arm(p, w, trunk)


class Beachwear:
    def __init__(self, args):
        self.meshopt = os.path.abspath(args.meshopt)
        self.builder = Builder(args)
        self.refs = {sex: Reference(self.builder, sex) for sex in 'mf'}
        self.cover = self.cover_weights()

    # --- shared topology ---------------------------------------------------------------------------

    def simplify(self, p, n, uv, tri, levels, extra=None):
        """Index lists for (triangles, error) pairs. `extra` columns, in metres, keep running straight over the result."""
        extra = np.zeros((len(p), 0)) if extra is None else extra
        with tempfile.TemporaryDirectory() as tmp:
            stem = os.path.join(tmp, 'm')
            (p * DM).astype(np.float32).tofile(stem + '.p')
            np.concatenate([n, uv, extra], 1).astype(np.float32).tofile(stem + '.a')
            np.asarray(tri).astype(np.uint32).tofile(stem + '.i')
            job = {'positions': stem + '.p', 'attributes': stem + '.a', 'indices': stem + '.i', 'out': stem + '.o', 'extra': [1.0] * extra.shape[1],
                   'levels': [[{'start': 0, 'count': int(np.size(tri)), 'target': int(k) * 3, 'error': e}] for k, e in levels]}
            json.dump({'meshes': [job]}, open(stem + '.json', 'w'))
            subprocess.run(['node', os.path.join(ROOT, 'scripts/people/simplify.mjs'), self.meshopt, stem + '.json'], check=True)
            counts = json.load(open(stem + '.o.json'))
            return [x.reshape(-1, 3) for x in np.split(np.fromfile(stem + '.o', np.uint32), np.cumsum(counts)[:-1])]

    def body(self):
        """The skin below the head with wrists and nape running on a little under the parts from people.bin.gz."""
        base, m = self.builder.mh.base, self.refs['m']
        edges = np.concatenate([base.tri_t[:, [0, 1]], base.tri_t[:, [1, 2]]])
        n = len(base.vt)
        _, label = connected_components(coo_matrix((np.ones(len(edges)), edges.T), shape=(n, n)), directed=False)
        island = label[base.tri_t[:, 0]]
        centre = m.v[base.tri].mean(1)
        toes, trunk = m.at['toesL'][1] + 0.2, np.abs(centre[:, 1] - m.at['chest'][1]) < 0.5
        keep = np.isin(island, np.concatenate([island[centre[:, 1] < toes], island[trunk & (np.abs(centre[:, 0]) < 1)]]))
        nape = (centre[:, 1] < m.at['head'][1] - 0.15) & ~keep & (centre[:, 1] > m.at['neck'][1]) & (self.outer(centre))
        wrist = np.minimum(*[np.linalg.norm(centre - m.at['hand' + s], axis=1) for s in 'LR']) < 0.75
        wrist &= ~keep
        inset = np.zeros(len(base.v))
        inset[np.unique(base.tri[nape | wrist])] = 1
        inset[np.unique(base.tri[keep])] = 0
        # Feather over the last ring so that the step lies out of sight.
        tri, tri_t = base.tri[keep | nape | wrist], base.tri_t[keep | nape | wrist]
        middle = (self.refs['m'].v + self.under_fabric(self.refs['f'].v)) / 2
        pairs, index = np.unique(np.stack([tri.reshape(-1), tri_t.reshape(-1)], 1), axis=0, return_inverse=True)
        nrm = normals(middle, tri)
        p, n, uv = middle[pairs[:, 0]], nrm[pairs[:, 0]], base.vt[pairs[:, 1]]
        # Corners settle where the edges of the fabric bend, so the cuts come out smooth.
        lines = np.stack([f(r.v, r.w) for r in self.refs.values() for f in r.lines()], 1)[pairs[:, 0]]
        lines = np.tanh(lines / 0.7) * 0.7 * DM
        near = self.simplify(p, n, uv, index.reshape(-1, 3), [(BODY, 0.004)], lines)[0]
        lists = [near] + self.simplify(p, n, uv, near, [(BODY * r, e) for r, e in LEVELS], lines * 1.5)
        self.full = tri
        self.ids, at, uv, lists = tidy(pairs, base.vt, lists, middle)
        return at, uv, lists, inset[self.ids]

    def outer(self, centre):
        """Leaves out the mouth cavity, which reaches down into the neck."""
        axis = self.refs['m'].at['neck'] + [0, 0, -0.05]
        return np.hypot(centre[:, 0], centre[:, 2] - axis[2] - 0.3) > 0.42

    def cover_weights(self):
        """How firmly fabric bridges the hollows of a woman's trunk, per MakeHuman vertex."""
        r = self.refs['f']
        v, y = r.v, r.v[:, 1]
        k = smooth(-0.75, -0.1, y) * smooth(4.75, 4.1, y) * smooth(0.75, 0.35, r.arm(r.w))
        body = np.unique(self.builder.mh.base.tri)
        body = body[k[body] > 0]
        n = normals(v, self.builder.mh.base.tri)
        area = np.zeros(len(v))
        for t in self.builder.mh.base.tri.T:
            np.add.at(area, t, np.linalg.norm(np.cross(*(v[self.builder.mh.base.tri[:, i]] - v[self.builder.mh.base.tri[:, 0]] for i in (1, 2))), axis=1))
        rows, cols, share = [], [], []
        for i, near in zip(body, cKDTree(v[body]).query_ball_point(v[body], 1.1)):
            near = body[near]
            near = near[n[near] @ n[i] > 0.1]
            s = area[near] * np.exp(-((v[near] - v[i]) ** 2).sum(1) / (2 * 0.42 ** 2))
            rows += [i] * len(near)
            cols += list(near)
            share += list(s / s.sum())
        self.graph = coo_matrix((share, (rows, cols)), shape=(len(v), len(v))).tocsr()
        return np.where(np.isin(np.arange(len(v)), body), k, 0)

    def under_fabric(self, v):
        """A woman's trunk as firm fabric shapes it: evened out over a few centimetres, whatever the mesh below."""
        v = v.copy()
        for _ in range(3):
            v += (self.graph @ v - v) * self.cover[:, None]
        return v

    def trunks(self):
        g = self.builder.garment('shorts')
        ref = self.refs['m']
        v = g.fit(ref.v)
        self.shorts = g
        edges = np.sort(np.concatenate([g.tri[:, [0, 1]], g.tri[:, [1, 2]], g.tri[:, [2, 0]]]), 1)
        edges, count = np.unique(edges, axis=0, return_counts=True)
        rim = np.unique(edges[count == 1])
        self.waist = rim[v[rim, 1] > ref.at['thighL'][1]]
        w = self.builder.fill_weights(g, v, ref.v)
        pairs, index = np.unique(np.stack([g.tri.reshape(-1), g.tri_t.reshape(-1)], 1), axis=0, return_inverse=True)
        tri = index.reshape(-1, 3)
        t = ref.leg(v)
        tri = tri[(t[pairs[tri][:, :, 0]] < HEM).any(1)]
        v = self.fit_trunks(ref.v, ref.at)
        uv = self.waist_uv(g, v, pairs)
        share = TRUNKS / len(tri)
        levels = [(len(tri) * min(1, share), 0.003)] + [(TRUNKS * max(r, 0.2) * 1.2, min(e, 0.02)) for r, e in LEVELS]
        lists = self.simplify(v[pairs[:, 0]], normals(v, g.tri)[pairs[:, 0]], uv, tri, levels)
        self.shorts_ids, at, uv, lists = tidy(np.stack([pairs[:, 0], np.arange(len(pairs))], 1), uv, lists, v)
        return at, uv, lists, w[self.shorts_ids]

    def fit_trunks(self, verts, joints):
        """The jeans of the casual suit cut off above the knee, widened and closed to a drawcord waist."""
        g, ref = self.shorts, self.refs['m']
        v, t = g.fit(verts), ref.leg(g.fit(ref.v))
        hip, knee = joints['thighL'][1], joints['calfL'][1]
        hem = hip + (knee - hip) * HEM
        flare = np.clip((t - 0.16) / (HEM - 0.16), 0, 1)[:, None]
        for side, tag in ((1, 'L'), (-1, 'R')):
            top, low = joints['thigh' + tag], joints['calf' + tag]
            on = v[:, 0] * side > 0
            axis = top + (low - top) * ((top[1] - v[on, 1:2]) / (top[1] - low[1]))
            v[on] += (v[on] - axis) * [1, 0, 1] * 0.26 * flare[on]
        v[:, 1] = np.where(t >= HEM, hem, np.maximum(v[:, 1], hem))
        # An even waistline, clear of the body and of a rash guard under it.
        fit = np.stack([np.ones(len(v)), v[:, 2], v[:, 0] ** 2], 1)
        level = fit @ np.linalg.lstsq(fit[self.waist], v[self.waist, 1], rcond=None)[0] + 0.15 + 0.35 * smooth(0.2, -0.9, v[:, 2])
        drop = np.zeros(len(v))
        drop[self.waist] = (level - v[:, 1])[self.waist]
        above = np.clip(1 - (level - v[:, 1]) / 0.5, 0, 1)
        _, near = cKDTree(v[self.waist]).query(v)
        v[:, 1] += drop[self.waist][near] * above
        skin = np.unique(self.full)
        n = normals(verts, self.full)
        _, near = cKDTree(verts[skin]).query(v)
        near = skin[near]
        gap = ((v - verts[near]) * n[near]).sum(1)
        lack = np.clip(0.075 - gap, -0.4 * smooth(0.2, 1, above), 0.4) * (t < 0.12)
        return v + n[near] * lack[:, None] * [1, 0, 1]

    def waist_uv(self, g, v, pairs):
        """The source is dark where a shirt hangs over it, so the waistband borrows the cloth a little below."""
        n = len(g.uv)
        edges = np.concatenate([g.tri_t[:, [0, 1]], g.tri_t[:, [1, 2]]])
        _, label = connected_components(coo_matrix((np.ones(len(edges)), edges.T), shape=(n, n)), directed=False)
        out, depth = g.uv[pairs[:, 1]].copy(), v[self.waist, 1].mean() - v[:, 1]
        for i, (p, t) in enumerate(pairs):
            if depth[p] < 1.3:
                own = label[g.tri_t[:, 0]] == label[t]
                lower = v[p] - [0, 0.95 * (1 - depth[p] / 1.3), 0]
                out[i] = self.builder.surface_uv(lower, v[g.tri[own]], g.uv[g.tri_t[own]])
        return out

    def tuck(self, waist):
        """How far each stored vertex may be pulled in below the waistband, from 0 at its edge to 1."""
        r = self.refs['m']
        v = self.fit_trunks(r.v, r.at)
        used = v[waist]
        gap = np.zeros(len(self.ids))
        for i, p in enumerate(r.v[self.ids]):
            around = np.arctan2(used[:, 0], used[:, 2]) - np.arctan2(p[0], p[2])
            around = np.abs((around + np.pi) % (2 * np.pi) - np.pi)
            gap[i] = used[around.argmin(), 1] - p[1]
        gap[r.arm(r.w[self.ids]) > 0.3] = -1
        return smooth(0.05, 0.45, gap)

    def build(self, rows, known):
        at, uv, levels, inset = self.body()
        s_at, s_uv, s_levels, s_w = self.trunks()
        self.tucked = self.tuck(self.waist)
        print('body', len(self.ids), 'corners', len(at), 'triangles', [len(x) for x in levels], 'trunks', len(self.shorts_ids), [len(x) for x in s_levels])
        blob, head = bytearray(), {'step': STEP, 'hem': HEM}

        def push(array, kind):
            while len(blob) % 4:
                blob.append(0)
            array = np.asarray(array)
            offset = len(blob)
            blob.extend(array.astype(kind).tobytes())
            return [offset, int(array.size)]

        def steps(columns):
            """Each column as differences from its row above: low bytes, then high bytes."""
            d = np.concatenate([np.diff(c, prepend=0) for c in columns]).astype('<i2')
            return push(np.concatenate([d & 255, (d >> 8) & 255]), np.uint8)

        def bones(w):
            order = np.argsort(-w, axis=1)[:, :4]
            top = np.take_along_axis(w, order, 1)
            byte = np.floor(top / top.sum(1, keepdims=True) * 255 + 0.5).astype(int)
            byte[:, 0] += 255 - byte.sum(1)
            return {'joint': push(np.where(byte > 0, order, 0).T, np.uint8), 'weight': push(byte.T, np.uint8)}
        unit = lambda a: steps(np.round(np.clip(a, 0, 1) * 4095).astype(int).T)
        lists = lambda ls: [steps([t[:, 0], t[:, 1] - t[:, 0], t[:, 2] - t[:, 1]]) for t in ls]
        head['body'] = {'count': len(self.ids), 'at': steps([at]), 'uv': unit(uv), **bones(self.builder.mh.weights[self.ids]),
                        'tuck': push(np.round(self.tucked * 255), np.uint8), 'inset': push(np.round(inset * 255), np.uint8), 'levels': lists(levels)}
        print('shared body', len(gzip.compress(bytes(blob), 9)))
        head['trunks'] = {'count': len(self.shorts_ids), 'at': steps([s_at]), 'uv': unit(s_uv), **bones(s_w),
                          'levels': lists(s_levels)}
        # Where the fabric lies: distance to its edge, positive under it, and to the seam of the sleeve.
        head['lines'] = {}
        for sex, kind in (('m', 'rash'), ('f', 'rash'), ('f', 'suit')):
            ref = self.refs[sex]
            p, w = (self.under_fabric(ref.v) if sex == 'f' else ref.v)[self.ids], ref.w[self.ids]
            far = lambda f: push(np.clip(np.round(f * DM / LINE), -127, 127), np.int8)
            head['lines'][f'{kind}_{sex}'] = far((ref.rash_guard if kind == 'rash' else ref.swimsuit)(p, w))
            head['lines'][f'sleeve_{sex}'] = far(ref.armhole(p, w))
        # People, as small differences from the average of their sex.
        figures = []
        for row in rows:
            person, verts, joints = self.builder.figure(row)
            ground = joints['hips'][1] - known[person['id']]['joints'][0][1] * 10
            assert np.allclose([(joints[b[0]] - [0, ground, 0]) * DM for b in BONES], known[person['id']]['joints'], atol=1e-3), person['id']
            if not person['masculine']:
                verts = self.under_fabric(verts)
            sole = verts[self.ids][:, 1].min()
            points = np.concatenate([verts[self.ids], self.fit_trunks(verts, joints)[self.shorts_ids]]) - [0, sole, 0]
            figures.append((person, np.round(points * DM / STEP).astype(int), (sole - ground) * DM))
        head['mean'], head['normal'], head['people'] = {}, {}, {}
        for sex in 'mf':
            mine = [f for f in figures if f[0]['masculine'] == (sex == 'm')]
            mean = np.round(np.mean([f[1] for f in mine], 0)).astype(int)
            head['mean'][sex] = steps(mean.T)
            ref = self.refs[sex].v
            n = normals(self.under_fabric(ref) if sex == 'f' else ref, self.full)
            if sex == 'f':
                n += (self.graph @ n - n) * self.cover[:, None]
                n /= np.linalg.norm(n, axis=1, keepdims=True).clip(1e-9)
            n = n[self.ids]
            head['normal'][sex] = push(np.round(n * 127).T, np.int8)
            for person, points, lift in mine:
                before = len(blob)
                head['people'][person['id']] = {'delta': steps((points - mean).T), 'lift': round(float(lift), 4)}
                print(person['id'], 'lift', round(lift, 4), 'packed', len(gzip.compress(bytes(blob[before:]), 9)))
        text = json.dumps(head, separators=(',', ':')).encode()
        text += b' ' * (-len(text) % 4)
        return struct.pack('<I', len(text)) + text + bytes(blob)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--data', required=True)
    parser.add_argument('--packs', required=True)
    parser.add_argument('--meshopt', required=True)
    parser.add_argument('--out', default=os.path.join(ROOT, 'public/people'))
    args = parser.parse_args()
    known = {p['id']: p for p in json.load(open(os.path.join(args.out, 'people.json')))['people']}
    data = Beachwear(args).build([r for r in ROWS if r[0] != 'player'], known)
    packed = gzip.compress(data, 9, mtime=0)
    with open(os.path.join(args.out, 'beachwear.bin.gz'), 'wb') as handle:
        handle.write(packed)
    print('bytes', len(data), 'packed', len(packed))


if __name__ == '__main__':
    main()
