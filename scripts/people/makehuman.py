"""Reads MakeHuman base mesh, targets, rig weights and fitted clothes (all CC0 assets)."""
import json
import os

import numpy as np

DM = 0.1  # MakeHuman works in decimetres

# Runtime bones: name, parent, MakeHuman bone whose head is the joint, prefixes of the source bones folded in.
SIDE = [
    ('clavicle', 'chest', 'clavicle', ['clavicle', 'shoulder01']),
    ('upperArm', 'clavicle', 'upperarm01', ['upperarm']),
    ('forearm', 'upperArm', 'lowerarm01', ['lowerarm']),
    ('hand', 'forearm', 'wrist', ['wrist', 'metacarpal', 'finger1-1']),
    ('fingers', 'hand', 'finger3-1', ['finger2-1', 'finger3-1', 'finger4-1', 'finger5-1']),
    ('fingerTips', 'fingers', 'finger3-2', ['finger2', 'finger3', 'finger4', 'finger5']),
    ('thumb', 'hand', 'finger1-2', ['finger1-2', 'finger1-3']),
    ('thigh', 'hips', 'upperleg01', ['upperleg']),
    ('calf', 'thigh', 'lowerleg01', ['lowerleg']),
    ('foot', 'calf', 'foot', ['foot']),
    ('toes', 'foot', 'toe3-1', ['toe']),
]
CORE = [
    ('hips', None, 'root', ['root', 'pelvis']),
    ('spine', 'hips', 'spine04', ['spine05', 'spine04']),
    ('ribs', 'spine', 'spine03', ['spine03']),
    ('chest', 'ribs', 'spine02', ['spine02', 'spine01', 'breast']),
    ('neck', 'chest', 'neck01', ['neck01', 'neck02']),
    ('head', 'neck', 'head', ['neck03', 'head', 'special', 'temporalis', 'oculi', 'risorius', 'levator',
                              'oris05', 'oris03', 'oris04', 'orbicularis04']),
    ('jaw', 'head', 'jaw', ['jaw', 'special04', 'oris01', 'oris02', 'oris06', 'oris07', 'tongue']),
    ('eyeL', 'head', 'eye.L', ['eye.L']),
    ('eyeR', 'head', 'eye.R', ['eye.R']),
    ('lidL', 'head', 'orbicularis03.L', ['orbicularis03.L']),
    ('lidR', 'head', 'orbicularis03.R', ['orbicularis03.R']),
]


def bone_table():
    rows = [(n, p, h, list(s)) for n, p, h, s in CORE]
    for tag in ('L', 'R'):
        for n, p, h, s in SIDE:
            parent = p if p in ('chest', 'hips') else p + tag
            rows.append((n + tag, parent, f'{h}.{tag}', [f'{x}|{tag}' for x in s]))
    return rows


BONES = bone_table()
BONE_INDEX = {row[0]: i for i, row in enumerate(BONES)}


def bone_for(source):
    """Longest matching prefix wins, so 'special04' reaches the jaw and 'special01' the head."""
    if source == 'oris06':  # the midline upper-lip bone; the sided ones belong to the corners of the lower lip
        return BONE_INDEX['head']
    best, score = None, -1
    for i, (_, _, _, prefixes) in enumerate(BONES):
        for p in prefixes:
            stem, _, tag = p.partition('|')
            if tag and not source.endswith('.' + tag):
                continue
            if source.startswith(stem) and len(stem) > score:
                best, score = i, len(stem)
    if best is None:
        raise ValueError(f'No runtime bone for {source}')
    return best


class Obj:
    """Polygons of an OBJ file, triangulated, with separate position and texture indices."""

    def __init__(self, path, group=None):
        v, vt, tri, tri_t = [], [], [], []
        current = ''
        with open(path) as handle:
            for line in handle:
                if line.startswith('v '):
                    v.append([float(x) for x in line.split()[1:4]])
                elif line.startswith('vt '):
                    vt.append([float(x) for x in line.split()[1:3]])
                elif line.startswith('g '):
                    current = line[2:].strip()
                elif line.startswith('f ') and (group is None or current == group):
                    c = [p.split('/') for p in line.split()[1:]]
                    p = [int(x[0]) - 1 for x in c]
                    t = [int(x[1]) - 1 if len(x) > 1 and x[1] else 0 for x in c]
                    for k in range(1, len(p) - 1):
                        tri.append([p[0], p[k], p[k + 1]])
                        tri_t.append([t[0], t[k], t[k + 1]])
        self.v = np.array(v)
        self.vt = np.array(vt) if vt else np.zeros((1, 2))
        self.tri = np.array(tri)
        self.tri_t = np.array(tri_t)


class MakeHuman:
    def __init__(self, data):
        self.data = data
        self.base = Obj(os.path.join(data, '3dobjs/base.obj'), 'body')
        self.targets = {}
        with open(os.path.join(data, 'rigs/default.mhskel')) as handle:
            skeleton = json.load(handle)
        self.joints = skeleton['joints']
        self.rig = skeleton['bones']
        with open(os.path.join(data, 'rigs/default_weights.mhw')) as handle:
            weights = json.load(handle)['weights']
        self.weights = np.zeros((len(self.base.v), len(BONES)))
        for name, pairs in weights.items():
            column = bone_for(name)
            for vertex, weight in pairs:
                self.weights[int(vertex), column] += weight
        total = self.weights.sum(1, keepdims=True)
        self.weights = np.divide(self.weights, total, out=np.zeros_like(self.weights), where=total > 0)

    def target(self, name):
        if name not in self.targets:
            index, delta = [], []
            with open(os.path.join(self.data, 'targets', name + '.target')) as handle:
                for line in handle:
                    if line.strip() and not line.startswith('#'):
                        p = line.split()
                        index.append(int(p[0]))
                        delta.append([float(x) for x in p[1:4]])
            self.targets[name] = (np.array(index, int), np.array(delta).reshape(-1, 3))
        return self.targets[name]

    def shape(self, person):
        """Base mesh with the macro and detail targets of one person applied."""
        verts = self.base.v.copy()

        def add(name, amount):
            if abs(amount) > 1e-4:
                index, delta = self.target(name)
                verts[index] += delta * amount

        gender = 'male' if person['masculine'] else 'female'
        old = person.get('old', 0.0)
        for race, share in person['race'].items():
            add(f'macrodetails/{race}-{gender}-young', share * (1 - old))
            add(f'macrodetails/{race}-{gender}-old', share * old)
        muscle, weight = person.get('muscle', 0.5), person.get('weight', 0.5)
        spread = lambda t: {'min': max(0, 1 - 2 * t), 'average': 1 - abs(2 * t - 1), 'max': max(0, 2 * t - 1)}
        for m, mw in spread(muscle).items():
            for w, ww in spread(weight).items():
                share = mw * ww
                add(f'macrodetails/universal-{gender}-young-{m}muscle-{w}weight', share * (1 - old))
                add(f'macrodetails/proportions/{gender}-young-{m}muscle-{w}weight-idealproportions',
                    share * person.get('ideal', 0.35))
        add(f'macrodetails/universal-{gender}-old-averagemuscle-averageweight', old)
        height = person.get('height', 0.0)
        add(f'macrodetails/height/{gender}-young-averagemuscle-averageweight-{"max" if height > 0 else "min"}height',
            abs(height))
        for name, amount in person.get('detail', {}).items():
            part, _, rest = name.partition('/')
            if rest.startswith('*'):  # both sides of the face
                add(f'{part}/l{rest[1:]}', amount)
                add(f'{part}/r{rest[1:]}', amount)
            else:
                add(name, amount)
        return verts

    def joint(self, verts, bone):
        return verts[self.joints[self.rig[bone]['head']]].mean(0)


class Garment:
    """An MHCLO asset: every vertex rides on three base vertices plus a scaled offset."""

    def __init__(self, folder, base_count):
        name = next(f for f in sorted(os.listdir(folder)) if f.endswith('.mhclo'))
        scales, refs, bary, offset = {}, [], [], []
        hidden = np.zeros(base_count, bool)
        obj_file, mode = None, ''
        with open(os.path.join(folder, name), encoding='utf-8', errors='replace') as handle:
            if not any(word in handle.read(4000) for word in ('CC0', 'CC-0')):
                raise ValueError(f'{name} does not state a CC0 licence')
        with open(os.path.join(folder, name), encoding='utf-8', errors='replace') as handle:
            for line in handle:
                p = line.split()
                if not p or p[0].startswith('#'):
                    continue
                if p[0] == 'obj_file':
                    obj_file = p[1]
                elif p[0] in ('x_scale', 'y_scale', 'z_scale'):
                    scales[p[0][0]] = (int(p[1]), int(p[2]), float(p[3]))
                elif p[0] == 'verts':
                    mode = 'verts'
                elif p[0] == 'delete_verts':
                    mode = 'delete'
                elif p[0] in ('weights', 'weights_file') or p[0][0].isalpha():
                    mode = '' if mode == 'delete' else mode
                elif mode == 'verts':
                    if len(p) == 1:
                        refs.append([int(p[0])] * 3)
                        bary.append([1, 0, 0])
                        offset.append([0, 0, 0])
                    else:
                        refs.append([int(x) for x in p[:3]])
                        bary.append([float(x) for x in p[3:6]])
                        offset.append([float(x) for x in p[6:9]] if len(p) >= 9 else [0, 0, 0])
                elif mode == 'delete':
                    k = 0
                    while k < len(p):
                        if k + 2 < len(p) and p[k + 1] == '-':
                            hidden[int(p[k]):int(p[k + 2]) + 1] = True
                            k += 3
                        else:
                            hidden[int(p[k])] = True
                            k += 1
        self.folder = folder
        self.obj = Obj(os.path.join(folder, obj_file))
        self.refs, self.bary, self.offset = np.array(refs), np.array(bary), np.array(offset)
        self.scales, self.hidden = scales, hidden
        self.tri, self.tri_t, self.vt = self.obj.tri, self.obj.tri_t, self.obj.vt

    def fit(self, verts):
        out = (verts[self.refs] * self.bary[:, :, None]).sum(1)
        for axis, key in enumerate('xyz'):
            a, b, rest = self.scales.get(key, (0, 0, 0))
            scale = abs(verts[a, axis] - verts[b, axis]) / rest if rest else 1
            out[:, axis] += self.offset[:, axis] * scale
        return out

    def weights(self, base_weights):
        w = (base_weights[self.refs] * np.maximum(self.bary, 0)[:, :, None]).sum(1)
        return w / np.maximum(w.sum(1, keepdims=True), 1e-9)

    def components(self):
        """Connected pieces, as a label per triangle."""
        parent = list(range(len(self.refs)))

        def find(i):
            while parent[i] != i:
                parent[i] = parent[parent[i]]
                i = parent[i]
            return i
        for a, b, c in self.tri:
            parent[find(a)] = find(b)
            parent[find(b)] = find(c)
        return np.array([find(t[0]) for t in self.tri])


def normals(verts, tri):
    n = np.zeros_like(verts)
    face = np.cross(verts[tri[:, 1]] - verts[tri[:, 0]], verts[tri[:, 2]] - verts[tri[:, 0]])
    for k in range(3):
        np.add.at(n, tri[:, k], face)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
