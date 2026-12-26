"""Texture sheets for clothes, faces, hands, hair and small parts, one 512 px layer each."""
import glob
import os
import zlib

import numpy as np
from PIL import Image

import textures as tx
from cast import GARMENTS, HAIR_FOLDERS
from makehuman import Garment, normals


def srgb_to_linear(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def material_maps(folder):
    maps = {}
    name = sorted(glob.glob(os.path.join(folder, '*.mhmat')))[0]
    for line in open(name, encoding='utf-8', errors='replace'):
        p = line.split(None, 1)
        if len(p) == 2 and p[0] in ('diffuseTexture', 'normalmapTexture', 'aomapTexture'):
            path = os.path.join(folder, p[1].strip())
            if os.path.exists(path):
                maps[p[0]] = p[1].strip()
    return maps


class Layers:
    def __init__(self):
        self.names, self.images, self.means = [], [], []

    def add(self, name, rgb, alpha=None):
        if alpha is None:
            alpha = np.ones(rgb.shape[:2], np.float32)
        linear = srgb_to_linear(np.clip(rgb, 0, 1))
        weight = (alpha > 0.5)[..., None]
        mean = (linear * weight).sum((0, 1)) / max(weight.sum(), 1)
        self.names.append(name)
        self.images.append((rgb, alpha))
        self.means.append([round(float(x), 4) for x in mean])

    def index(self, name):
        return self.names.index(name)


class Painter:
    """The painting half of the builder. Expects `mh`, `layers`, `reference`, `pack` and the face and hand boxes."""

    def garment_layer(self, name, g):
        folder = self.pack(GARMENTS[name][0])
        mode = GARMENTS[name][2]
        maps = material_maps(folder)
        mask = tx.island_mask(g.vt, g.tri_t, g.box)
        shade = tx.relief(folder, maps.get('normalmapTexture'), maps.get('aomapTexture'), g.box)
        alpha = np.ones((tx.SIZE, tx.SIZE), np.float32)
        if mode == 'plain':
            rgb = np.repeat((0.86 * shade * tx.weave(zlib.crc32(name.encode())))[..., None], 3, -1)
        else:
            rgb = tx.as_float(tx.crop_uv(tx.load(os.path.join(folder, maps['diffuseTexture'])), g.box, (tx.SIZE, tx.SIZE)))
            if mode == 'grey':
                grey = tx.luminance(rgb)
                grey = grey / max(np.percentile(grey[mask], 90), 1e-3) * 0.88
                rgb = np.repeat(grey[..., None], 3, -1)
            rgb = rgb * shade[..., None]
        if g.options.get('print'):
            rgb, alpha = self.print_on(g, rgb, alpha)
        rgb = tx.bleed(np.clip(rgb, 0, 1), mask)
        self.layers.add(name, rgb, alpha)

    def print_on(self, g, rgb, alpha):
        """Chest prints and hoodie details, projected from the front onto the garment."""
        sex = 'f' if 'female' in g.folder else 'm'
        body = self.reference[sex]
        fitted = g.fit(body)
        n = normals(fitted, g.tri)
        collar = self.mh.joint(body, 'clavicle.L')[1]
        if g.options['print'] == 'ucsd':
            words = tx.lettering([('UCSD', 150)], 460, 118)
            size, centre, colour = (1.35, 0.35), (0, collar - 1.2), np.array([0.96, 0.75, 0.10])
        else:
            words = tx.lettering([('TRITONS', 104), ('LA JOLLA, CALIFORNIA', 38)], 560, 190)
            size, centre, colour = (1.75, 0.6), (0, collar - 1.15), np.array([0.95, 0.93, 0.88])
        ink = words[..., None]
        shade = rgb.copy()

        def at(bary, t):
            p = (fitted[t] * bary[:, :, None]).sum(1)
            front = (n[t] * bary[:, :, None]).sum(1)[:, 2] > 0.25
            uv = np.stack([(p[:, 0] - centre[0]) / size[0] + 0.5, (p[:, 1] - centre[1]) / size[1] + 0.5], -1)
            inside = front & (uv > 0).all(1) & (uv < 1).all(1)
            cover = np.where(inside, tx.sample(ink, np.clip(uv, 0, 0.999))[:, 0], 0)
            line = np.zeros(len(p))
            if g.options.get('hood'):
                x, y = np.abs(p[:, 0]), p[:, 1] - self.mh.joint(body, 'spine04')[1]
                edge = np.where(y > 0.55, 0.62 + (1.35 - y) * 0.55, 1.06)
                pocket = (y > -0.75) & (y < 1.35) & front
                line = np.where(pocket & (np.abs(x - edge) < 0.028), 0.45, 0)
                line = np.where(front & (x < edge) & (np.abs(y - 1.35) < 0.028), 0.45, line)
            return np.stack([cover, line, np.zeros(len(p))], -1), np.ones(len(p))
        paint = np.zeros((tx.SIZE, tx.SIZE, 3))
        self.paint(paint, g, at)
        cover, line = paint[..., :1], paint[..., 1:2]
        rgb = rgb * (1 - line)
        rgb = rgb * (1 - cover) + colour * (shade / 0.86) * cover
        return rgb, alpha * (1 - cover[..., 0])

    @staticmethod
    def paint(target, g, at):
        pairs = {}
        for t, tt in zip(g.tri, g.tri_t):
            pairs[tuple(tt)] = t
        keys = np.array(list(pairs))
        tx.rasterise(target, g.uv, lambda bary, tt: at(bary, pairs[tuple(tt)]), keys)

    # --- skin -----------------------------------------------------------------------------------

    def skin_source(self, name):
        path = next(p for p in glob.glob(self.pack(f'system/skins/{name}/*.png')))
        image = tx.load(path)
        cheek = tx.as_float(image.resize((512, 512), Image.LANCZOS))[60:200, 60:200].reshape(-1, 3).mean(0)
        return image, cheek

    def body_layer(self, name):
        key = 'skin_' + name
        if key not in self.layers.names:
            image, _ = self.skin_source(name)
            self.layers.add(key, tx.as_float(image.resize((tx.SIZE, tx.SIZE), Image.LANCZOS)))
        return self.layers.index(key)

    def face_layer(self, person, verts):
        """Face and hands of one person at close to source resolution, with brows, beard and lips painted in."""
        image, _ = self.skin_source(person['skin'])
        base = self.mh.base
        rows = 336
        face = tx.as_float(tx.crop_uv(image, self.face_box, (tx.SIZE, rows)))
        hands = tx.as_float(tx.crop_uv(image, self.hand_box, (tx.SIZE, tx.SIZE - rows)))
        lo, span = np.array(self.face_box[:2]), np.array(self.face_box[2:]) - self.face_box[:2]
        uv = (base.vt - lo) / span
        tris, tris_t = base.tri[self.face], base.tri_t[self.face]
        colour = np.array([(person['hair'] >> s & 255) / 255 for s in (16, 8, 0)])
        rng = np.random.default_rng(zlib.crc32(person['id'].encode()))

        # Where each texel sits on the head, for beard and lips.
        where = np.zeros((rows, tx.SIZE, 3))
        lookup = {tuple(tt): t for t, tt in zip(tris, tris_t)}
        tx.rasterise(where, uv, lambda b, tt: ((verts[lookup[tuple(tt)]] * b[:, :, None]).sum(1), np.ones(len(b))), tris_t)
        lip = verts[self.mh.joints[self.mh.rig['oris01']['head']]].mean(0)
        nose = verts[self.mh.joints[self.mh.rig['oris05']['head']]].mean(0)
        x, y, z = where[..., 0], where[..., 1] - lip[1], where[..., 2]
        filled = z > 0.1
        smooth = lambda a, b, v: np.clip((v - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((v - a) / (b - a), 0, 1))
        lips = np.sqrt((x / 0.30) ** 2 + (y / 0.13) ** 2)
        jaw = smooth(0.42 + 0.0, 0.05, y - np.abs(x) * 0.55) * smooth(1.05, 0.75, np.abs(x) - 0.0)
        moustache = smooth(0.34, 0.26, np.abs(x)) * smooth(0.10, 0.14, y) * smooth(nose[1] - lip[1] + 0.02, nose[1] - lip[1] - 0.05, y)
        region = np.maximum(jaw * smooth(0.95, 1.2, lips), moustache) * filled
        region *= smooth(-1.1, -0.75, y)
        speck = np.asarray(tx.to_image(rng.random((rows, tx.SIZE)).astype(np.float32)).filter(tx.ImageFilter.GaussianBlur(0.9)), np.float32) / 255
        speck = np.clip((speck - 0.5) * 2.2 + 0.5, 0, 1)
        if person.get('stubble') or person.get('beard'):
            density = person.get('beard') or person['stubble'] * 0.42
            cover = region * density * (0.55 + 0.6 * speck if person.get('beard') else 0.25 + 0.75 * speck)
            cover = np.clip(cover, 0, 0.94)[..., None]
            face = face * (1 - cover) + (colour * 0.8) * cover
        if not person['masculine']:
            tone = smooth(1.05, 0.75, lips)[..., None] * filled[..., None] * 0.30
            face = face * (1 - tone) + face * np.array([0.93, 0.62, 0.62]) * tone

        brow = Garment(self.pack(f'system/eyebrows/eyebrow{person["brow"]:03d}'), len(base.v))
        fitted = brow.fit(verts)
        # The stock brows dip toward the nose, which reads as a scowl.
        fitted[:, 1] += 0.045 + 0.012 * np.clip(1 - np.abs(fitted[:, 0]) / 0.42, 0, 1)
        hair_map = tx.as_float(tx.load(glob.glob(self.pack(f'system/eyebrows/eyebrow{person["brow"]:03d}/*.png'))[0], 'RGBA'))
        corner = verts[tris]
        brow_uv = np.array([self.surface_uv(p, corner, uv[tris_t]) for p in fitted])
        pairs = {tuple(tt): t for t, tt in zip(brow.tri, brow.tri_t)}

        def strands(b, tt):
            texel = tx.sample(hair_map, (brow.vt[tt] * b[:, :, None]).sum(1))
            return np.tile(colour * 0.85, (len(b), 1)), np.clip(texel[:, 3] * 1.25, 0, 0.92)
        flat = np.array([pairs[tuple(tt)] for tt in map(tuple, brow.tri_t)])
        order = {tuple(t): tt for t, tt in zip(flat, brow.tri_t)}
        big = np.asarray(tx.to_image(face).resize((tx.SIZE * 3, rows * 3), Image.BICUBIC), np.float32) / 255
        tx.rasterise(big, brow_uv, lambda b, t: strands(b, order[tuple(t)]), flat)
        face = tx.as_float(tx.to_image(big).resize((tx.SIZE, rows), Image.LANCZOS))
        self.layers.add('face_' + person['id'], np.concatenate([face, hands]).astype(np.float32))
        return rows / tx.SIZE

    @staticmethod
    def surface_uv(p, corner, uv):
        near = np.argsort(((corner.mean(1) - p) ** 2).sum(1))[:12]
        best, found = 1e9, None
        for k in near:
            a, b, c = corner[k]
            ab, ac, ap = b - a, c - a, p - a
            d00, d01, d11, d20, d21 = ab @ ab, ab @ ac, ac @ ac, ap @ ab, ap @ ac
            det = d00 * d11 - d01 * d01
            if det < 1e-12:
                continue
            v, w = (d11 * d20 - d01 * d21) / det, (d00 * d21 - d01 * d20) / det
            bary = np.clip([1 - v - w, v, w], 0, 1)
            bary /= bary.sum()
            gap = np.linalg.norm(bary @ corner[k] - p)
            if gap < best:
                best, found = gap, bary @ uv[k]
        return found

    # --- hair and small things --------------------------------------------------------------------

    def hair_layer(self, name):
        if name in self.layers.names:
            return self.layers.index(name)
        folder = self.pack(HAIR_FOLDERS.get(name, 'system/hair/' + name))
        image = tx.as_float(tx.load(os.path.join(folder, material_maps(folder)['diffuseTexture']), 'RGBA').resize((tx.SIZE, tx.SIZE), Image.LANCZOS))
        rgb, alpha = image[..., :3], image[..., 3]
        solid = alpha > 0.5
        grey = tx.luminance(rgb)
        mean = grey[solid].mean()
        # Keep strand contrast, drop the colour: the person's hair tint supplies it.
        grey = np.clip(0.55 + (grey - mean) * 0.45 / max(grey[solid].std() * 2.2, 0.05), 0.12, 1)
        rgb = tx.bleed(np.repeat(grey[..., None], 3, -1), solid)
        self.layers.add(name, rgb, alpha)
        return self.layers.index(name)

    def small_things(self):
        """Eyes, teeth, lashes and plain materials on one sheet of 128 px cells."""
        if 'small' in self.layers.names:
            return self.layers.index('small')
        sheet = np.full((tx.SIZE, tx.SIZE, 4), [0.8, 0.8, 0.8, 1], np.float32)

        def put(col, row, cells, image):
            s = cells * 128
            sheet[row * 128:row * 128 + s, col * 128:col * 128 + s] = np.asarray(image.convert('RGBA').resize((s, s), Image.LANCZOS), np.float32) / 255
        for i, iris in enumerate(['brown', 'brownlight', 'blue', 'green']):
            put(i % 2, i // 2, 1, Image.open(self.pack(f'system/eyes/materials/{iris}_eye.png')))
        teeth = Image.open(glob.glob(self.pack('system/teeth/teeth_base/*.png'))[0])
        put(2, 0, 1, teeth)
        put(3, 0, 1, Image.open(glob.glob(self.pack('system/eyelashes/eyelashes01/*.png'))[0]))
        weave = np.clip(0.8 * tx.weave(5, 0.09)[:128, :128], 0, 1)
        sheet[128:256, 256:384, :3] = weave[..., None]
        sheet[128:256, 384:512, :3] = 0.8
        screen = np.full((128, 128, 3), [0.10, 0.12, 0.16], np.float32)
        for i, (y, w, c) in enumerate([(14, 70, 0.75), (34, 96, 0.4), (52, 80, 0.4), (76, 60, 0.75), (96, 100, 0.4)]):
            screen[y:y + 10, 14:14 + w] = c
        sheet[256:384, 0:128, :3] = screen
        self.layers.add('small', sheet[..., :3], sheet[..., 3])
        return self.layers.index('small')

    @staticmethod
    def cell(uv, col, row, inset=0.03):
        uv = np.clip(uv, 0, 1) * (1 - 2 * inset) + inset
        return np.stack([(col + uv[:, 0]) / 4, 1 - (row + 1 - uv[:, 1]) / 4], -1)
