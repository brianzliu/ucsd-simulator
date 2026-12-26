"""Generated add-ons fitted to one dressed body: hood, backpack, headphones, phone, helmet."""
import numpy as np

from makehuman import BONE_INDEX, normals


def grid(points, closed_u=False, closed_v=False):
    """Triangles and unit UVs for a (rows, columns, 3) grid of points."""
    rows, cols = points.shape[:2]
    index = np.arange(rows * cols).reshape(rows, cols)
    tri = []
    for r in range(rows if closed_v else rows - 1):
        for c in range(cols if closed_u else cols - 1):
            a, b = index[r, c], index[r, (c + 1) % cols]
            d, e = index[(r + 1) % rows, c], index[(r + 1) % rows, (c + 1) % cols]
            tri += [[a, b, e], [a, e, d]]
    u, v = np.meshgrid(np.linspace(0, 1, cols), np.linspace(0, 1, rows))
    return points.reshape(-1, 3), np.array(tri), np.stack([u, v], -1).reshape(-1, 2)


def join(meshes):
    v, t, uv, base = [], [], [], 0
    for mv, mt, muv in meshes:
        v.append(mv)
        t.append(mt + base)
        uv.append(muv)
        base += len(mv)
    return np.concatenate(v), np.concatenate(t), np.concatenate(uv)


def outward(verts, tri, centre=None):
    """Flips the winding when most faces look at the centre."""
    centre = verts.mean(0) if centre is None else centre
    n = np.cross(verts[tri[:, 1]] - verts[tri[:, 0]], verts[tri[:, 2]] - verts[tri[:, 0]])
    away = ((verts[tri].mean(1) - centre) * n).sum()
    return tri if away > 0 else tri[:, ::-1]


def rounded_box(size, centre, power=0.32, rows=9, cols=20):
    lat = np.linspace(-np.pi / 2, np.pi / 2, rows)
    lon = np.linspace(0, 2 * np.pi, cols, endpoint=False)
    s = lambda a: np.sign(np.sin(a)) * np.abs(np.sin(a)) ** power
    c = lambda a: np.sign(np.cos(a)) * np.abs(np.cos(a)) ** power
    points = np.stack([np.outer(c(lat), c(lon)), np.repeat(s(lat)[:, None], cols, 1), np.outer(c(lat), s(lon))], -1)
    v, t, uv = grid(points * np.array(size) / 2 + centre, closed_u=True)
    return v, outward(v, t), uv


class Probe:
    """Finds the outer surface of the dressed body along an axis."""

    def __init__(self, verts, tri):
        self.p = verts[tri]

    def hit(self, axis, at, sign):
        others = [i for i in range(3) if i != axis]
        a, b, c = (self.p[:, k][:, others] for k in range(3))
        det = (b[:, 1] - c[:, 1]) * (a[:, 0] - c[:, 0]) + (c[:, 0] - b[:, 0]) * (a[:, 1] - c[:, 1])
        det = np.where(np.abs(det) < 1e-12, 1e-12, det)
        x, y = at
        l0 = ((b[:, 1] - c[:, 1]) * (x - c[:, 0]) + (c[:, 0] - b[:, 0]) * (y - c[:, 1])) / det
        l1 = ((c[:, 1] - a[:, 1]) * (x - c[:, 0]) + (a[:, 0] - c[:, 0]) * (y - c[:, 1])) / det
        inside = (l0 >= 0) & (l1 >= 0) & (l0 + l1 <= 1)
        if not inside.any():
            return None
        depth = (self.p[:, 0, axis] * l0 + self.p[:, 1, axis] * l1 + self.p[:, 2, axis] * (1 - l0 - l1))[inside]
        return depth.max() if sign > 0 else depth.min()


def ribbon(path, across, normal, width, thickness):
    """A padded strap along a path."""
    profile = np.array([[-0.5, 0], [-0.42, 1], [0.42, 1], [0.5, 0], [0.42, -0.2], [-0.42, -0.2]])
    points = path[:, None] + across[:, None] * profile[None, :, :1] * width + normal[:, None] * profile[None, :, 1:] * thickness
    v, t, uv = grid(points, closed_u=True)
    return v, t[:, ::-1], uv


def smooth(path, count):
    path = np.array(path)
    for _ in range(2):
        path[1:-1] = path[1:-1] * 0.5 + (path[:-2] + path[2:]) * 0.25
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
    t = np.linspace(0, s[-1], count)
    return np.stack([np.interp(t, s, path[:, k]) for k in range(3)], -1)


def backpack(verts, tri, joints):
    """Units are decimetres, as in the base mesh."""
    probe = Probe(verts, tri)
    shoulder = joints['upperArmL']
    neck = joints['neck']
    top, reach = shoulder[1] + 0.05, abs(shoulder[0])
    back = min(filter(None.__ne__, (probe.hit(2, (x, top - d), -1) for x in (-0.5, 0, 0.5) for d in (0.6, 1.4, 2.2))))
    depth = 1.45
    centre = np.array([0, top - 2.15, back - depth / 2 + 0.12])
    meshes = [
        rounded_box((2.85, 4.5, depth), centre),
        rounded_box((2.3, 2.0, 0.6), centre + [0, -0.95, -depth / 2 - 0.05], rows=7, cols=16),
        rounded_box((2.5, 0.22, 0.14), centre + [0, 1.1, -depth / 2 - 0.02], rows=5, cols=12),
    ]
    straps = []
    for side in (-1, 1):
        x0 = side * reach * 0.52
        path = [[x0 * 0.7, top - 0.35, back + 0.05]]
        ridge_z = neck[2]
        for z in np.linspace(back + 0.25, ridge_z + 0.35, 6):
            y = probe.hit(1, (x0, z), 1)
            if y is not None:
                path.append([x0, y + 0.13, z])
        for d in np.linspace(0.45, 2.9, 8):
            x = side * (reach * 0.52 + 0.30 * max(0, d - 1.1) / 1.8)
            z = probe.hit(2, (x, top - d), 1)
            if z is not None:
                path.append([x, top - d, z + 0.11])
        low = top - 3.15
        flank = side * (abs(path[-1][0]) + 0.38)
        path.append([flank, low - 0.05, (path[-1][2] + back) / 2])
        path.append([side * 1.25, low - 0.25, back + 0.02])
        path = smooth(path, 22)
        tangent = np.gradient(path, axis=0)
        tangent /= np.linalg.norm(tangent, axis=1, keepdims=True)
        core = np.array([0, 0, neck[2]]) * [1, 0, 1] + path * [0.35, 1, 0]
        core[:, 1] = np.minimum(path[:, 1], top - 0.7)
        out = path - core
        out -= (out * tangent).sum(1, keepdims=True) * tangent
        out /= np.linalg.norm(out, axis=1, keepdims=True)
        across = np.cross(tangent, out)
        straps.append(ribbon(path, across, out, 0.46, 0.09))
    return join(meshes), join(straps)


def headphones(joints, ear, crown):
    """`ear` is the outer point of the left ear, `crown` the height of the hair above it."""
    angles = np.linspace(np.radians(-4), np.radians(184), 25)
    rx, ry = ear[0] + 0.12, crown - ear[1] + 0.06
    path = np.stack([np.cos(angles) * rx, ear[1] + np.maximum(0, np.sin(angles)) * ry, np.full(25, ear[2])], -1)
    out = path - [0, ear[1], ear[2]]
    out /= np.linalg.norm(out, axis=1, keepdims=True)
    band = ribbon(path, np.tile([0, 0, 1.0], (25, 1)), out, 0.24, 0.07)
    meshes = [band]
    for side in (-1, 1):
        ring = np.linspace(0, 2 * np.pi, 16, endpoint=False)
        rows = [(0.0, 0.30), (0.02, 0.38), (0.14, 0.38), (0.18, 0.33), (0.30, 0.31), (0.33, 0.22), (0.33, 0.0)]
        points = np.array([[[side * (ear[0] - 0.05 + d), ear[1] - 0.02 + np.sin(a) * r * 1.12, ear[2] + np.cos(a) * r * 0.95]
                            for a in ring] for d, r in rows])
        v, t, uv = grid(points, closed_u=True)
        meshes.append((v, outward(v, t), uv))
    return join(meshes)


def phone(joints):
    wrist, palm, index, little = (joints[k] for k in ('handR', 'fingersR', 'indexR', 'littleR'))
    along = palm - wrist
    along /= np.linalg.norm(along)
    across = index - little
    across -= along * (across @ along)
    across /= np.linalg.norm(across)
    face = np.cross(across, along)
    # The palm looks toward the body's midline.
    if face[0] < 0:
        face = -face
    centre = palm + along * 0.25 + face * 0.32
    v, t, uv = rounded_box((0.72, 1.48, 0.085), [0, 0, 0], power=0.18, rows=5, cols=16)
    screen = np.array([[-0.33, -0.69, 0.05], [0.33, -0.69, 0.05], [0.33, 0.69, 0.05], [-0.33, 0.69, 0.05]])
    axes = np.stack([across, along, face])
    return (v @ axes + centre, outward(v, t, np.zeros(3)), uv), (screen @ axes + centre, face)


def hood(joints, probe):
    """A hood lying folded behind the neck."""
    neck = joints['neck']
    turn = np.linspace(np.radians(-128), np.radians(128), 27)  # zero looks backward
    ring = np.linspace(0, 2 * np.pi, 10, endpoint=False)
    rows = []
    for a in turn:
        back = (np.cos(a) + 1) / 2
        front = max(0, (abs(a) - np.radians(70)) / np.radians(58))
        radius = 0.62 + 0.22 * back
        centre = neck + [np.sin(a) * radius * 1.08, -0.18 + 0.12 * back - 0.62 * front ** 1.3, -np.cos(a) * radius + 0.06 + 0.12 * front]
        thick, fall = 0.13 + 0.17 * back, 0.17 + 0.42 * back ** 1.5
        away = np.array([np.sin(a), 0, -np.cos(a)])
        rows.append([centre + away * (np.cos(r) * thick + max(0, -np.sin(r)) * 0.10 * back) + [0, np.sin(r) * fall * (0.45 if np.sin(r) > 0 else 1), 0] for r in ring])
    v, t, uv = grid(np.array(rows), closed_u=True)
    return v, t if (np.cross(v[t[0][1]] - v[t[0][0]], v[t[0][2]] - v[t[0][0]]) @ (v[t[0][0]] - neck)) > 0 else t[:, ::-1], uv


def helmet(crown_low, crown_high, half_width, front, back):
    """A vented cycling helmet over the hair."""
    lat, lon = np.linspace(0.02, np.pi / 2, 9), np.linspace(0, 2 * np.pi, 29)[:-1]
    centre = np.array([0, crown_low, (front + back) / 2])
    size = np.array([half_width, crown_high - crown_low, (front - back) / 2])
    points = []
    for la in lat[::-1]:
        rim = np.sin(la)
        ridge = 1 + 0.035 * np.cos(lon * 7) * np.sin(2 * (np.pi / 2 - la)) ** 0.5
        points.append(np.stack([np.cos(lon) * rim * size[0] * ridge, np.full(28, np.cos(la)) * size[1] * ridge,
                                np.sin(lon) * rim * size[2] * ridge], -1) + centre)
    points.append(points[0] * [0.93, 1, 0.93] + [0, 0.02, centre[2] * 0.07])
    order = points[-1:] + points[:-1]
    v, t, uv = grid(np.array(order), closed_u=True)
    return v, outward(v, t, centre), uv


def bind(bone, count):
    w = np.zeros((count, len(BONE_INDEX)))
    w[:, BONE_INDEX[bone]] = 1
    return w


__all__ = ['backpack', 'bind', 'headphones', 'helmet', 'hood', 'normals', 'phone', 'Probe']
