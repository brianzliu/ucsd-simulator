#!/usr/bin/env python3
"""Builds the people used for the player, passers-by and story characters.

Source: MakeHuman base mesh, targets, rig and clothes, all released under CC0 (docs/people.md lists each one).
Needs numpy, scipy and Pillow, plus `npm install --no-save meshoptimizer` for the levels of detail.

  python3 scripts/build_people.py --data <makehuman/data> --packs <folder of unpacked asset packs> \
      --meshopt node_modules/meshoptimizer [--only player,white_m1]

Writes public/people/people.json, people.bin.gz and the texture strips.
"""
import argparse
import glob
import gzip
import json
import os
import re
import subprocess
import sys
import tempfile
import zlib

import numpy as np
from scipy.spatial import cKDTree

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'people'))
import accessories as kit  # noqa: E402
import textures as tx  # noqa: E402
from cast import GARMENTS, HAIR, HAIR_FOLDERS, IRIS, RACE, ROWS, SAME_LAYER, SKIN  # noqa: E402
from makehuman import BONES, BONE_INDEX, DM, Garment, MakeHuman, normals  # noqa: E402
from painting import Layers, Painter  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PARTS = ['skin', 'eyes', 'lashes', 'teeth', 'hair', 'top', 'inner', 'bottom', 'shoes', 'pack', 'straps',
         'headphones', 'glasses', 'cap', 'helmet', 'phone']
PART = {name: i for i, name in enumerate(PARTS)}
# Triangles kept at each distance as a share of the closest level, and the error allowed in metres.
LEVELS = [(1.0, 0.0015), (0.42, 0.008), (0.14, 0.025), (0.035, 0.09)]
# Most triangles a part may use up close. Parts missing here keep their own detail.
BUDGET = {'skin': 9500, 'teeth': 500, 'lashes': 200, 'hair': 4200, 'shoes': 1500, 'cap': 700, 'glasses': 420, 'top': 2600, 'bottom': 2000}
FINE_ONLY = {'lashes', 'teeth'}



class Builder(Painter):
    def __init__(self, args):
        self.args = args
        self.mh = MakeHuman(args.data)
        self.layers = Layers()
        self.garments = {}
        self.boxes = {}
        self.arm_share = None
        self.reference = {sex: self.mh.shape({'masculine': sex == 'm', 'race': {'caucasian': 1}}) for sex in 'mf'}
        base = self.mh.base
        centre = self.reference['m'][base.tri].mean(1)
        w = self.mh.weights[base.tri[:, 0]]
        share = lambda names: w[:, [BONE_INDEX[n] for n in names]].sum(1) > 0.5
        u = base.vt[base.tri_t][:, :, 0].mean(1)
        self.face = share(['head', 'jaw', 'lidL', 'lidR']) & (centre[:, 2] > 0.85) & (centre[:, 1] > 5.9) & (u > 0.6)
        self.hands = share([n + s for n in ('hand', 'fingers', 'fingerTips', 'thumb') for s in 'LR'])
        self.face_box = self.uv_box(base.vt[base.tri_t[self.face]])
        self.hand_box = self.uv_box(base.vt[base.tri_t[self.hands]])

    @staticmethod
    def uv_box(uv, pad=0.004):
        uv = uv.reshape(-1, 2)
        lo, hi = uv.min(0) - pad, uv.max(0) + pad
        return (*np.maximum(lo, 0), *np.minimum(hi, 1))

    def pack(self, folder):
        return os.path.join(self.args.packs, folder)

    def garment(self, name):
        if name not in self.garments:
            folder, piece, _, options = GARMENTS[name]
            g = Garment(self.pack(folder), len(self.mh.base.v))
            keep = np.ones(len(g.tri), bool)
            if piece != 'all':
                fitted = g.fit(self.reference['f' if 'female' in folder else 'm'])
                label = g.components()
                for part in np.unique(label):
                    y = fitted[g.tri[label == part]][:, :, 1]
                    keep[label == part] = (y.max() > 3) == (piece == 'top')
            g.tri, g.tri_t = g.tri[keep], g.tri_t[keep]
            box = self.uv_box(g.vt[g.tri_t])
            g.uv = (g.vt - box[:2]) / (np.array(box[2:]) - box[:2])
            g.name, g.options, g.box = name, options, box
            g.layer = SAME_LAYER.get(name, name)
            self.garments[name] = g
            if g.layer in GARMENTS and g.layer not in self.layers.names:
                self.garment_layer(g.layer if g.layer != name else name, g)
        return self.garments[name]

    # --- one person -------------------------------------------------------------------------------

    def figure(self, row):
        """Bare vertices and joints of one person, in decimetres. scripts/build_beachwear.py uses them too."""
        name, family, sex, (muscle, weight, height, old), hair, top, bottom, shoes, brow, extras = row
        rng = np.random.default_rng(zlib.crc32(name.encode()))
        n = int(name[-1]) - 1 if name[-1].isdigit() else 0
        detail = {}
        spread = [('head/head-scale-horiz', 0.35), ('head/head-scale-vert', 0.25), ('nose/nose-scale-vert', 0.4),
                  ('nose/nose-scale-horiz', 0.45), ('nose/nose-hump', 0.4), ('nose/nose-point-width', 0.4),
                  ('mouth/mouth-scale-horiz', 0.35), ('mouth/mouth-lowerlip-volume', 0.4),
                  ('mouth/mouth-upperlip-volume', 0.4), ('chin/chin-width', 0.4), ('chin/chin-prominent', 0.35),
                  ('chin/chin-height', 0.3), ('cheek/*-cheek-bones', 0.45), ('cheek/*-cheek-volume', 0.4),
                  ('eyes/*-eye-scale', 0.25), ('neck/neck-scale-horiz', 0.2)]
        for key, reach in spread:
            amount = rng.uniform(-reach, reach)
            detail[f'{key}-{"incr" if amount > 0 else "decr"}'] = abs(amount)
        detail['head/head-' + rng.choice(['oval', 'round', 'square', 'rectangular', 'diamond', 'invertedtriangular'])] = rng.uniform(0.15, 0.45)
        detail['mouth/mouth-angles-up'] = rng.uniform(0.1, 0.45)
        person = {'id': name, 'family': family, 'masculine': sex == 'm', 'race': RACE[family], 'muscle': muscle,
                  'weight': weight, 'old': old, 'detail': detail, 'skin': SKIN[family][sex],
                  'brow': brow, 'hair': HAIR[family][n], **extras}
        if old >= 0.3 and family == 'white':
            person['skin'] = 'middleage_caucasian_' + ('male' if sex == 'm' else 'female')
        verts = self.mh.shape(person)
        base = self.mh.base
        bare = verts[np.unique(base.tri)][:, 1]
        verts = verts * (height * 10 / (bare.max() - bare.min()))
        verts = self.narrow(verts, 0.34 if sex == 'm' else 0.2)
        joints = {b[0]: self.mh.joint(verts, b[2]) for b in BONES}
        for tag in 'LR':
            joints['index' + tag] = self.mh.joint(verts, 'finger2-1.' + tag)
            joints['little' + tag] = self.mh.joint(verts, 'finger5-1.' + tag)
        return person, verts, joints

    def person(self, row):
        name, hair, top, bottom, shoes = row[0], *row[4:8]
        person, verts, joints = self.figure(row)
        base = self.mh.base
        pieces = []

        def add(part, v, tri, uv, tri_uv, layer, w):
            pieces.append({'part': part, 'v': v, 'tri': tri, 'uv': uv, 'tri_uv': tri_uv, 'layer': layer, 'w': w})

        worn = {}
        for slot, item in (('top', top), ('bottom', bottom), ('shoes', shoes)):
            if slot == 'bottom' and item == top:
                continue
            g = self.garment(item)
            v = g.fit(verts)
            if g.options.get('loose'):
                v = v + normals(v, g.tri) * g.options['loose'] * np.clip((v[:, 1:2] - joints['hips'][1] + 1.2) / 1.2, 0.3, 1)
            worn[slot] = [g, v, g.tri, g.tri_t, g.hidden.copy()]

        crotch = joints['hips'][1] - 0.75
        if 'bottom' in worn:
            g, v, tri, tri_t, hidden = worn['bottom']
            if g.options.get('cut'):
                knee = joints['calfL'][1]
                hem = knee + 0.45
                keep = (v[tri][:, :, 1] > hem).any(1)
                tri, tri_t = tri[keep], tri_t[keep]
                v = v.copy()
                flare = np.clip((crotch - v[:, 1]) / (crotch - hem), 0, 1)[:, None]
                for side, tag in ((1, 'L'), (-1, 'R')):
                    axis_top, axis_low = joints['thigh' + tag], joints['calf' + tag]
                    on = (v[:, 0] * side > 0)
                    t = (axis_top[1] - v[on, 1:2]) / (axis_top[1] - axis_low[1])
                    axis = axis_top + (axis_low - axis_top) * t
                    away = (v[on] - axis) * [1, 0, 1]
                    v[on] += away * 0.30 * flare[on]
                v[:, 1] = np.maximum(v[:, 1], hem)
                hidden &= verts[:, 1] > hem + 0.35
                worn['bottom'][1:5] = [v, tri, tri_t, hidden]
            if 'top' in worn and worn['top'][0].name != bottom:
                shirt = worn['top'][1][np.unique(worn['top'][2])]
                trunk = shirt[np.abs(shirt[:, 0]) < 0.9]
                hem_top = np.percentile(trunk[:, 1], 1)
                keep = ~(v[tri][:, :, 1] > hem_top + 0.75).all(1)
                worn['bottom'][2], worn['bottom'][3] = tri[keep], tri_t[keep]
                tuck = np.clip((v[:, 1] - hem_top + 0.1) / 0.3, 0, 1)[:, None]
                worn['bottom'][1] = v - normals(v, tri) * 0.10 * tuck
                # Body under the overlap stays hidden from whichever garment covers it.
                worn['top'][4] &= verts[:, 1] > hem_top + 0.15
                worn['bottom'][4] &= verts[:, 1] < hem_top + 0.9

        if 'bottom' in worn:
            legs = worn['bottom'][1][np.unique(worn['bottom'][2])]
            hem = legs[:, 1].min()
            if hem < joints['calfL'][1] - 1.5:  # full-length legs cover the socks
                g, v, tri, tri_t, _ = worn['shoes']
                keep = ~(v[tri][:, :, 1] > hem + 0.12).all(1)
                worn['shoes'][2:4] = [tri[keep], tri_t[keep]]

        hidden = np.zeros(len(verts), bool)
        for g, v, tri, tri_t, mask in worn.values():
            hidden |= mask
        verts_shown = verts.copy()
        for slot in ('top', 'bottom'):
            if slot in worn:
                g, v, tri, _, _ = worn[slot]
                hidden |= self.tuck(verts_shown, verts, v, tri)
        visible = ~hidden[base.tri].all(1)

        split = self.face_layer(person, verts)
        layer_face, layer_body = self.layers.index('face_' + name), self.body_layer(person['skin'])
        lo, hi = np.array(self.face_box[:2]), np.array(self.face_box[2:])
        uv_face = (base.vt - lo) / (hi - lo) * [1, split] + [0, 1 - split]
        lo, hi = np.array(self.hand_box[:2]), np.array(self.hand_box[2:])
        uv_hand = (base.vt - lo) / (hi - lo) * [1, 1 - split]
        w = self.mh.weights
        for mask, uv, layer in ((self.face, uv_face, layer_face), (self.hands, uv_hand, layer_face),
                                (~self.face & ~self.hands, base.vt, layer_body)):
            keep = mask & visible
            add('skin', verts_shown, base.tri[keep], uv, base.tri_t[keep], layer, w)

        small = self.small_things()
        eye = Garment(self.pack('system/eyes/low-poly'), len(verts))
        n = int(name[-1]) - 1 if name[-1].isdigit() else 0
        iris = IRIS.get(person['family'], ['brown', 'brown', 'brown'])[n]
        column = ['brown', 'brownlight', 'blue', 'green'].index(iris)
        add('eyes', eye.fit(verts), eye.tri, self.cell(eye.vt, column % 2, column // 2, 0), eye.tri_t, small, eye.weights(w))
        lash = Garment(self.pack('system/eyelashes/eyelashes01'), len(verts))
        add('lashes', lash.fit(verts), lash.tri, self.cell(lash.vt, 3, 0, 0), lash.tri_t, small, self.lash_weights(lash, verts, joints))
        teeth = Garment(self.pack('system/teeth/teeth_base'), len(verts))
        fitted = teeth.fit(verts)
        tw = np.zeros((len(fitted), len(BONES)))
        label = teeth.components()
        for part in np.unique(label):
            ids = np.unique(teeth.tri[label == part])
            tw[ids, BONE_INDEX['jaw' if fitted[ids, 1].mean() < joints_mouth(self.mh, verts) else 'head']] = 1
        add('teeth', fitted, teeth.tri, self.cell(teeth.vt, 2, 0, 0), teeth.tri_t, small, tw)

        layer = self.hair_layer(hair)
        locks = Garment(self.pack(HAIR_FOLDERS.get(hair, 'system/hair/' + hair)), len(verts))
        hv = locks.fit(verts)
        add('hair', hv, locks.tri, locks.vt, locks.tri_t, layer, self.hair_weights(hv, joints))

        for slot, (g, v, tri, tri_t, _) in worn.items():
            gw = self.fill_weights(g, v, verts)
            add(slot, v, tri, g.uv, tri_t, self.layers.index(g.layer), gw)
        dressed_v = np.concatenate([p['v'][p['tri']].reshape(-1, 3) for p in pieces if p['part'] in ('skin', 'top')])
        dressed_t = np.arange(len(dressed_v)).reshape(-1, 3)
        top_g, top_v, top_tri = worn['top'][0], worn['top'][1], worn['top'][2]
        top_w = next(p['w'] for p in pieces if p['part'] == 'top')
        nearest = lambda points: top_w[np.unique(top_tri)][((points[:, None] - top_v[np.unique(top_tri)][None]) ** 2).sum(-1).argmin(1)]

        if top_g.options.get('hood'):
            v, tri, uv = kit.hood(joints, None)
            add('top', v, tri, uv * 0.10 + self.plain_patch(top_g), tri, self.layers.index(top_g.layer), nearest(v))
        (v, tri, uv), (sv, stri, suv) = kit.backpack(dressed_v, dressed_t, joints)
        add('pack', v, tri, self.cell(uv, 2, 1), tri, small, kit.bind('chest', len(v)))
        add('straps', sv, stri, self.cell(suv, 2, 1), stri, small, nearest(sv))

        skull = verts[np.unique(base.tri[self.mh.weights[base.tri[:, 0], BONE_INDEX['head']] > 0.5])]
        ears = skull[(skull[:, 1] > joints['jaw'][1]) & (skull[:, 1] < joints['eyeL'][1] + 0.15) & (skull[:, 2] < joints['eyeL'][2] - 0.4)]
        ear = ears[ears[:, 0].argmax()].copy()
        ear[1] = joints['eyeL'][1] - 0.22
        cap_of_hair = hv[(np.abs(hv[:, 0]) < 0.35) & (np.abs(hv[:, 2] - ear[2]) < 0.35)]
        crown = max(cap_of_hair[:, 1].max() if len(cap_of_hair) else 0, skull[:, 1].max())
        v, tri, uv = kit.headphones(joints, ear, crown)
        add('headphones', v, tri, self.cell(uv, 3, 1), tri, small, kit.bind('head', len(v)))

        specs = Garment(self.pack('glasses01/clothes/spamrakuen_tbm_glasses_frames_01'), len(verts))
        v = specs.fit(verts)
        add('glasses', v, specs.tri, self.cell(specs.vt * 0 + 0.5, 3, 1), specs.tri_t, small, kit.bind('head', len(v)))
        hat = Garment(self.pack('hats01/clothes/toigo_maga_hat'), len(verts))
        v = hat.fit(verts)
        middle = np.array([0, joints['eyeL'][1], v[:, 2].mean()])
        v = middle + (v - middle) * [1.04, 1.03, 1.04]
        # Let the crown out where hair would show through it.
        out = (v - middle) / np.linalg.norm(v - middle, axis=1, keepdims=True)
        gap = hv[None] - v[:, None]
        above = (gap * out[:, None]).sum(-1)
        beside = np.sqrt(np.maximum((gap ** 2).sum(-1) - above ** 2, 0))
        lift = np.where(beside < 0.3, above, 0).max(1).clip(0, 0.35)
        lift[v[:, 2] > skull[:, 2].max() + 0.1] = 0  # the brim keeps its shape
        around = [np.linalg.norm(v - p, axis=1) < 0.4 for p in v]
        for _ in range(2):
            lift = np.maximum(lift * 0.6, np.array([lift[near].mean() for near in around]))
        v = v + out * (lift + 0.04)[:, None]
        add('cap', v, hat.tri, self.cell(hat.vt, 3, 1), hat.tri_t, small, kit.bind('head', len(v)))
        head_hair = hv[hv[:, 1] > joints['eyeL'][1] + 0.35]
        low = joints['eyeL'][1] + 0.42
        v, tri, uv = kit.helmet(low, crown + 0.22, max(np.abs(head_hair[:, 0]).max(), 0.78) + 0.10,
                                max(head_hair[:, 2].max(), skull[:, 2].max() - 0.15) + 0.12, head_hair[:, 2].min() - 0.10)
        add('helmet', v, tri, self.cell(uv, 3, 1), tri, small, kit.bind('head', len(v)))
        (v, tri, uv), (sv, facing) = kit.phone(joints)
        add('phone', v, tri, self.cell(uv, 3, 1), tri, small, kit.bind('handR', len(v)))
        quad = np.array([[0, 1, 2], [0, 2, 3]])
        if np.cross(sv[1] - sv[0], sv[2] - sv[0]) @ facing < 0:
            quad = quad[:, ::-1]
        add('phone', sv, quad, self.cell(np.array([[0, 0], [1, 0], [1, 1], [0, 1.0]]), 0, 2), quad, small, kit.bind('handR', 4))
        return self.assemble(person, pieces, joints, verts, worn)

    def narrow(self, verts, inward):
        """Brings the arms in toward the trunk: the modelled shoulders are an athlete's once the arms hang down."""
        if self.arm_share is None:
            w = self.mh.weights
            body = np.unique(self.mh.base.tri)
            arm = [i for i, b in enumerate(BONES) if re.match(r'(upperArm|forearm|hand|finger|thumb)', b[0])]
            collar = [i for i, b in enumerate(BONES) if b[0].startswith('clavicle')]
            share = w[:, arm].sum(1) + 0.55 * w[:, collar].sum(1)
            _, near = cKDTree(self.mh.base.v[body]).query(self.mh.base.v)
            self.arm_share = np.clip(share, 0, 1)[body][near]
        out = verts.copy()
        out[:, 0] -= np.sign(verts[:, 0]) * np.minimum(np.abs(verts[:, 0]), inward) * self.arm_share
        return out

    def tuck(self, shown, verts, cloth, tri):
        """Pulls skin back under cloth lying on it. Returns the skin far enough from a hem to drop altogether."""
        edges = np.sort(np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]), 1)
        pairs, count = np.unique(edges, axis=0, return_counts=True)
        rim = cloth[np.unique(pairs[count == 1])]
        used = np.unique(tri)
        body = np.unique(self.mh.base.tri)
        gap, near = cKDTree(cloth[used]).query(verts[body])
        rim_gap, _ = cKDTree(rim).query(verts[body])
        skin_n = normals(verts, self.mh.base.tri)[body]
        cloth_n = normals(cloth, tri)[used][near]
        under = (gap < 0.45) & ((skin_n * cloth_n).sum(1) > 0.3)
        depth = 0.10 * np.clip((rim_gap - 0.15) / 0.3, 0, 1) * under
        shown[body] -= skin_n * depth[:, None]
        out = np.zeros(len(verts), bool)
        out[body[under & (rim_gap > 0.9)]] = True
        return out

    def plain_patch(self, g):
        """A corner of the chest cloth away from seams and prints, as a UV offset."""
        body = self.reference['m']
        fitted = g.fit(body)
        spot = self.mh.joint(body, 'spine02') + [0.55, -0.6, 0]
        centre = fitted[g.tri].mean(1)
        back = centre[:, 2] < spot[2] - 0.4
        k = np.where(back, ((centre - spot) ** 2)[:, :2].sum(1), 1e9).argmin()
        return g.uv[g.tri_t[k]].mean(0) - 0.05

    def fill_weights(self, g, v, verts):
        w = g.weights(self.mh.weights)
        empty = w.sum(1) < 0.5
        if empty.any():
            body = np.unique(self.mh.base.tri)
            near = ((v[empty][:, None] - verts[body][None]) ** 2).sum(-1).argmin(1)
            w[empty] = self.mh.weights[body][near]
        return w

    @staticmethod
    def lash_weights(lash, verts, joints):
        v = lash.fit(verts)
        w = np.zeros((len(v), len(BONES)))
        label = lash.components()
        for part in np.unique(label):
            ids = np.unique(lash.tri[label == part])
            tag = 'L' if v[ids, 0].mean() > 0 else 'R'
            upper = v[ids, 1].mean() > joints['eye' + tag][1]
            w[ids, BONE_INDEX['lid' + tag if upper else 'head']] = 1
        return w

    @staticmethod
    def hair_weights(v, joints):
        w = np.zeros((len(v), len(BONES)))
        low, high = joints['neck'][1] - 0.2, joints['head'][1] - 0.35
        t = np.clip((v[:, 1] - low) / (high - low), 0, 1)
        t = t * t * (3 - 2 * t)
        w[:, BONE_INDEX['head']] = t
        w[:, BONE_INDEX['chest']] = 1 - t
        return w

    # --- output -----------------------------------------------------------------------------------

    def assemble(self, person, pieces, joints, verts, worn):
        g, shoe_v, shoe_tri, _, _ = worn['shoes']
        shoes = shoe_v[np.unique(shoe_tri)]
        ground = shoes[:, 1].min()
        out = {k: [] for k in ('p', 'n', 'uv', 'j', 'w', 'layer', 'part')}
        faces, base = [], 0
        stats = {}
        for piece in pieces:
            tri, tri_uv = piece['tri'], piece['tri_uv']
            keys = np.stack([tri.reshape(-1), tri_uv.reshape(-1)], -1)
            unique, inverse = np.unique(keys, axis=0, return_inverse=True)
            inverse = inverse.reshape(-1)
            n = normals(piece['v'], self.mh.base.tri if piece['part'] == 'skin' else tri)
            w = piece['w'][unique[:, 0]]
            order = np.argsort(-w, axis=1)[:, :4]
            top = np.take_along_axis(w, order, 1)
            top = top / np.maximum(top.sum(1, keepdims=True), 1e-9)
            byte = np.floor(top * 255 + 0.5).astype(int)
            byte[:, 0] += 255 - byte.sum(1)
            out['p'].append((piece['v'][unique[:, 0]] - [0, ground, 0]) * DM)
            out['n'].append(n[unique[:, 0]])
            out['uv'].append(piece['uv'][unique[:, 1]])
            out['j'].append(order)
            out['w'].append(byte)
            out['layer'].append(np.full(len(unique), piece['layer']))
            out['part'].append(np.full(len(unique), PART[piece['part']]))
            faces.append((piece['part'], inverse.reshape(-1, 3) + base))
            stats[piece['part']] = stats.get(piece['part'], 0) + len(tri)
            base += len(unique)
        arrays = {k: np.concatenate(v) for k, v in out.items()}
        soles = {}
        for tag, side in (('L', 1), ('R', -1)):
            s = (shoes[shoes[:, 0] * side > 0] - [0, ground, 0]) * DM
            low = s[s[:, 1] < 0.03]
            soles[tag] = {'x': round(float(low[:, 0].mean()), 4), 'heel': round(float(low[:, 2].min()), 4),
                          'ball': round(float(joints['toes' + tag][2] * DM), 4), 'toe': round(float(low[:, 2].max()), 4)}
        meta = {
            'id': person['id'], 'family': person['family'], 'masculine': person['masculine'], 'old': person['old'],
            'hair': person['hair'], 'height': round(float((verts[np.unique(self.mh.base.tri)][:, 1].max() - ground) * DM), 4),
            'joints': [[round(float(c), 4) for c in (joints[b[0]] - [0, ground, 0]) * DM] for b in BONES],
            'knuckles': {k + t: [round(float(c), 4) for c in (joints[k + t] - [0, ground, 0]) * DM]
                         for k in ('index', 'little') for t in 'LR'},
            'soles': soles, 'layers': {k: self.layers.names[int(arrays['layer'][arrays['part'] == PART[k]][0])]
                                       for k in ('skin', 'hair', 'top', 'bottom', 'shoes') if (arrays['part'] == PART[k]).any()},
        }
        print(person['id'], 'height', meta['height'], 'vertices', base, 'triangles', sum(stats.values()), stats, flush=True)
        return meta, arrays, faces


def joints_mouth(mh, verts):
    return verts[mh.joints[mh.rig['oris01']['head']]].mean(0)[1] + 0.02


def make_levels(people, meshopt):
    with tempfile.TemporaryDirectory() as tmp:
        jobs = []
        for i, (meta, a, faces) in enumerate(people):
            stem = os.path.join(tmp, str(i))
            a['p'].astype(np.float32).tofile(stem + '.p')
            np.concatenate([a['n'], a['uv']], 1).astype(np.float32).tofile(stem + '.a')
            np.concatenate([f for _, f in faces]).astype(np.uint32).tofile(stem + '.i')
            levels = []
            for level, (ratio, error) in enumerate(LEVELS):
                parts, start = [], 0
                for part, f in faces:
                    count = f.size
                    limit = BUDGET.get(part, 1e9) * 3 * count / sum(f2.size for p2, f2 in faces if p2 == part)
                    share = ratio * min(1, limit / count)
                    if level > 0 and part in FINE_ONLY or level > 1 and part in ('eyes', 'phone', 'glasses'):
                        share = 0
                    parts.append({'start': start, 'count': count, 'target': int(count * share), 'error': error})
                    start += count
                levels.append(parts)
            jobs.append({'positions': stem + '.p', 'attributes': stem + '.a', 'indices': stem + '.i', 'levels': levels, 'out': stem + '.o'})
        job = os.path.join(tmp, 'job.json')
        json.dump({'meshes': jobs}, open(job, 'w'))
        subprocess.run(['node', os.path.join(ROOT, 'scripts/people/simplify.mjs'), os.path.abspath(meshopt), job], check=True)
        return [(np.fromfile(j['out'], np.uint32), json.load(open(j['out'] + '.json'))) for j in jobs]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--data', required=True)
    parser.add_argument('--packs', required=True)
    parser.add_argument('--meshopt', required=True)
    parser.add_argument('--only')
    parser.add_argument('--out', default=os.path.join(ROOT, 'public/people'))
    args = parser.parse_args()
    only = set(args.only.split(',')) if args.only else None
    builder = Builder(args)
    people = [builder.person(row) for row in ROWS if not only or row[0] in only]
    levels = make_levels(people, args.meshopt)
    os.makedirs(args.out, exist_ok=True)
    blob, meta = bytearray(), []

    def push(array):
        while len(blob) % 4:
            blob.append(0)
        offset = len(blob)
        blob.extend(array.tobytes())
        return offset
    for (info, a, _), (index, counts) in zip(people, levels):
        used, index = np.unique(index, return_inverse=True)
        index = index.reshape(-1)
        a = {k: v[used] for k, v in a.items()}
        n = len(a['p'])
        lo, hi = a['p'].min(0), a['p'].max(0)
        info['vertices'] = n
        info['bounds'] = [[round(float(x), 5) for x in lo], [round(float(x), 5) for x in hi]]
        info['levels'] = counts
        info['position'] = push(np.round((a['p'] - lo) / (hi - lo) * 65535).astype('<u2'))
        info['normal'] = push(np.round(a['n'] * 127).astype(np.int8))
        uv = np.clip(a['uv'], -1, 2)
        info['uv'] = push(np.round((uv + 1) / 3 * 65535).astype('<u2'))
        info['joint'] = push(a['j'].astype(np.uint8))
        info['weight'] = push(a['w'].astype(np.uint8))
        info['layer'] = push(a['layer'].astype(np.uint8))
        info['part'] = push(a['part'].astype(np.uint8))
        assert n < 65536
        info['index'] = push(index.astype('<u2'))
        meta.append(info)
    with open(os.path.join(args.out, 'people.bin.gz'), 'wb') as handle:
        handle.write(gzip.compress(bytes(blob), 9, mtime=0))
    layers = builder.layers
    per_strip = 16
    strips = []
    for old in glob.glob(os.path.join(args.out, 'layers-*')):
        os.remove(old)
    for start in range(0, len(layers.names), per_strip):
        chunk = layers.images[start:start + per_strip]
        rgb = np.concatenate([c for c, _ in chunk])
        alpha = np.concatenate([a for _, a in chunk])
        k = start // per_strip
        tx.to_image(rgb).save(os.path.join(args.out, f'layers-{k}.webp'), quality=88, method=6)
        tx.to_image(alpha).save(os.path.join(args.out, f'layers-{k}-alpha.webp'), quality=80, method=6)
        strips.append(len(chunk))
    json.dump({
        'version': 1, 'bones': [[b[0], BONE_INDEX[b[1]] if b[1] else -1] for b in BONES], 'parts': PARTS,
        'layers': layers.names, 'means': layers.means, 'strips': strips, 'layerSize': tx.SIZE, 'people': meta,
    }, open(os.path.join(args.out, 'people.json'), 'w'), separators=(',', ':'))
    print('layers', len(layers.names), 'bytes', len(blob), 'vertices', [m['vertices'] for m in meta], 'levels', [[c // 3 for c in m['levels']] for m in meta])


if __name__ == '__main__':
    main()
