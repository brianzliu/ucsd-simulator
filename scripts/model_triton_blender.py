"""Author the Triton Center exteriors in Blender, in site-local metres (x east, z south, y up).

Input: JSON list written by scripts/build_triton_center.mjs. Each item carries the surveyed volumes (rings, tops,
grade) from src/world/buildingMeshes/tritonCenterSurvey.ts plus the trace record (doors, features). Every detail is
tagged in map-agents/areas/triton_center/README.md as surveyed, photo-fitted or unverified.
"""

import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

PALETTE = {
    # name: (hex, roughness, metallic, emission strength, alpha)
    "Cream board concrete": ("d9d5c8", 0.88, 0.0, 0, 1),
    "Cream concrete column": ("d4cfc0", 0.82, 0.0, 0, 1),
    "Concrete soffit": ("9a978e", 0.92, 0.0, 0, 1),
    "Dark concrete plinth": ("55534d", 0.93, 0.0, 0, 1),
    "Black metal panel": ("272a30", 0.55, 0.45, 0, 1),
    "Black metal panel alt": ("30343b", 0.55, 0.45, 0, 1),
    "Panel joint": ("14161a", 0.9, 0.0, 0, 1),
    "Dark window reveal": ("1b1d22", 0.8, 0.1, 0, 1),
    "Curtain glass teal": ("27465c", 0.12, 0.55, 0, 1),
    "Curtain glass blue": ("304f68", 0.10, 0.60, 0, 1),
    "Curtain glass dark": ("1b2d3a", 0.12, 0.50, 0, 1),
    "Glass lobby": ("3b5a66", 0.10, 0.45, 0, 1),
    "Glass lit warm": ("7d7c66", 0.2, 0.2, 0.25, 1),
    "Aluminium mullion": ("22262a", 0.45, 0.6, 0, 1),
    "Sun blade": ("33373c", 0.5, 0.55, 0, 1),
    "Spandrel charcoal": ("2f3338", 0.6, 0.35, 0, 1),
    "Roof membrane": ("b6b8b4", 0.95, 0.0, 0, 1),
    "Roof dark membrane": ("4a4b4a", 0.95, 0.0, 0, 1),
    "Parapet cap": ("c7c8c4", 0.6, 0.3, 0, 1),
    "Glass guardrail": ("8fb0b8", 0.1, 0.1, 0, 0.45),
    "Steel rail": ("3a3f43", 0.5, 0.6, 0, 1),
    "Galvanized steel": ("9fa3a2", 0.55, 0.65, 0, 1),
    "Stair tread": ("565c60", 0.65, 0.5, 0, 1),
    "Equipment housing": ("a7aba9", 0.7, 0.2, 0, 1),
    "Louvre grille": ("6a7173", 0.6, 0.3, 0, 1),
    "Silver mesh screen": ("c4c7c8", 0.45, 0.65, 0, 1),
    "LED screen peach": ("6b5a64", 0.35, 0.1, 0.55, 1),
    "LED screen teal": ("4a6272", 0.35, 0.1, 0.55, 1),
    "LED disc peach": ("e8a363", 0.4, 0.0, 0.8, 1),
    "LED disc teal": ("66bfd0", 0.4, 0.0, 0.8, 1),
    "LED disc butter": ("f0cf6a", 0.4, 0.0, 0.8, 1),
    "Wood soffit": ("b97c4a", 0.7, 0.0, 0, 1),
    "Wood slat": ("a87244", 0.72, 0.0, 0, 1),
    "White lettering": ("ecebe4", 0.5, 0.2, 0.15, 1),
    "Health lettering": ("e8e7e2", 0.5, 0.2, 0.1, 1),
    "Teal lettering": ("1d4850", 0.45, 0.3, 0, 1),
    "Silver panel A": ("b6b9ba", 0.32, 0.72, 0, 1),
    "Silver panel B": ("aeb2b4", 0.34, 0.72, 0, 1),
    "Silver panel C": ("bcbfbf", 0.30, 0.72, 0, 1),
    "Strauss glazing": ("30454d", 0.1, 0.5, 0, 1),
    "Tan stone panel": ("c8b896", 0.85, 0.0, 0, 1),
    "Tan stone panel alt": ("beae8c", 0.85, 0.0, 0, 1),
    "Tan stone band": ("b9a883", 0.88, 0.0, 0, 1),
    "Hall louvre": ("3b3f40", 0.5, 0.5, 0, 1),
    "Hall glazing": ("26373f", 0.1, 0.5, 0, 1),
    "Slate panel": ("3b3f45", 0.7, 0.2, 0, 1),
    "Slate rib": ("2b2e33", 0.7, 0.2, 0, 1),
    "Garage concrete": ("b9b4a6", 0.9, 0.0, 0, 1),
    "Garage louvre": ("b0a083", 0.7, 0.2, 0, 1),
    "Garage louvre dark": ("8c7f66", 0.7, 0.2, 0, 1),
    "Garage dark opening": ("2a2a28", 0.9, 0.0, 0, 1),
    "Pergola cream steel": ("d8cfb6", 0.58, 0.45, 0, 1),
    "Solar panel": ("15283f", 0.28, 0.5, 0, 1),
    "Solar frame": ("a9afb3", 0.5, 0.6, 0, 1),
    "Drum core": ("1a1c21", 0.5, 0.5, 0, 1),
    "Drum glass": ("42535c", 0.1, 0.4, 0.05, 1),
    "Veil mesh": ("a6aeb0", 0.5, 0.6, 0, 0.30),
    "Veil rod": ("8e9496", 0.5, 0.7, 0, 1),
    "Light bar": ("e9d8f2", 0.4, 0.0, 1.2, 1),
    "Blade bronze": ("7e6a45", 0.55, 0.6, 0.15, 1),
    "Trident blue": ("2fa8dc", 0.4, 0.0, 1.6, 1),
    "Trident gold": ("f1c232", 0.4, 0.0, 1.4, 1),
    "Wood sculpture": ("a65a33", 0.7, 0.0, 0, 1),
    "Dark core cap": ("202226", 0.5, 0.5, 0, 1),
}


def channel(c):
    c = c / 255
    return c / 12.92 if c < 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def material_library():
    out = {}
    for name, (color, rough, metal, emit, alpha) in PALETTE.items():
        rgb = tuple(channel(int(color[i:i + 2], 16)) for i in (0, 2, 4))
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        bsdf.inputs["Base Color"].default_value = (*rgb, 1)
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = metal
        if emit:
            bsdf.inputs["Emission Color"].default_value = (*rgb, 1)
            bsdf.inputs["Emission Strength"].default_value = emit
        if alpha < 1:
            bsdf.inputs["Alpha"].default_value = alpha
            try:
                mat.blend_method = "BLEND"
            except Exception:
                pass
            try:
                mat.surface_render_method = "BLENDED"
            except Exception:
                pass
        mat.diffuse_color = (*rgb, alpha)
        out[name] = mat
    return out


def bp(point):
    x, y, z = point
    return (x, -z, y)


class Parts:
    """Faces batched per feature group so repeated bays export as a few meshes."""

    def __init__(self, materials):
        self.materials = materials
        self.groups = {}

    def face(self, group, mat, points):
        if len(points) < 3:
            return
        vertices, faces, slots = self.groups.setdefault(group, ([], [], []))
        faces.append(tuple(range(len(vertices), len(vertices) + len(points))))
        vertices.extend(map(bp, points))
        slots.append(mat)

    def quad(self, group, mat, a, b, c, d):
        self.face(group, mat, [a, b, c, d])

    def hexa(self, group, mat, v):
        for quad in [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (3, 2, 6, 7), (0, 3, 7, 4), (1, 5, 6, 2)]:
            self.face(group, mat, [v[i] for i in quad])

    def box(self, group, mat, x0, x1, y0, y1, z0, z1):
        if x1 - x0 < 1e-4 or y1 - y0 < 1e-4 or z1 - z0 < 1e-4:
            return
        v = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
        self.hexa(group, mat, v)

    def beam(self, group, mat, a, b, thickness, thickness2=None):
        start, end = Vector(a), Vector(b)
        along = end - start
        if along.length < 1e-3:
            return
        up = Vector((0, 1, 0))
        u = along.cross(up)
        if u.length < 1e-3:
            u = along.cross(Vector((1, 0, 0)))
        u = u.normalized() * thickness / 2
        v = along.cross(u).normalized() * (thickness2 or thickness) / 2
        outline = [u + v, u - v, -u - v, -u + v]
        rings = [[tuple(p + d) for d in outline] for p in (start, end)]
        self.face(group, mat, list(reversed(rings[0])))
        self.face(group, mat, rings[1])
        for i in range(4):
            j = (i + 1) % 4
            self.face(group, mat, [rings[0][i], rings[0][j], rings[1][j], rings[1][i]])

    def cylinder(self, group, mat, cx, cz, y0, y1, radius, sides=12, cap=True):
        ring = [(cx + radius * math.cos(k * math.tau / sides), cz + radius * math.sin(k * math.tau / sides)) for k in range(sides)]
        for k in range(sides):
            (ax, az), (bx, bz) = ring[k], ring[(k + 1) % sides]
            self.face(group, mat, [(ax, y0, az), (ax, y1, az), (bx, y1, bz), (bx, y0, bz)])
        if cap:
            self.face(group, mat, [(x, y1, z) for x, z in ring])

    def lettering(self, group, text, center, f, width, size, mat, flat=None):
        """3-D lettering standing on a wall whose outward normal is f=(fx, fz)."""
        font = bpy.data.curves.new(group + text, "FONT")
        font.body = text
        font.align_x = "CENTER"
        font.align_y = "CENTER"
        font.size = size
        font.extrude = 0.025
        obj = bpy.data.objects.new(group + text, font)
        bpy.context.collection.objects.link(obj)
        obj.location = bp(center)
        obj.rotation_euler = (math.pi / 2, 0, math.atan2(f[0], f[1]))
        bpy.context.view_layer.update()
        dims = obj.dimensions.x or 1
        if dims > width:
            obj.scale = (width / dims,) * 3
        obj.data.materials.append(self.materials[mat])
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        bpy.ops.object.convert(target="MESH")
        obj.select_set(False)

    def finish(self):
        for group, (vertices, faces, slots) in self.groups.items():
            mesh = bpy.data.meshes.new(group)
            mesh.from_pydata(vertices, [], faces)
            mesh.update()
            used = tuple(dict.fromkeys(slots))
            for name in used:
                mesh.materials.append(self.materials[name])
            index = {name: i for i, name in enumerate(used)}
            for poly, name in zip(mesh.polygons, slots):
                poly.material_index = index[name]
            obj = bpy.data.objects.new(group, mesh)
            bpy.context.scene.collection.objects.link(obj)


class Edge:
    """A ring edge with outward normal f (rings are positive-area, so f = (dz, -dx) / length)."""

    def __init__(self, a, b):
        self.a, self.b = a, b
        dx, dz = b[0] - a[0], b[1] - a[1]
        self.L = math.hypot(dx, dz)
        self.t = (dx / self.L, dz / self.L) if self.L else (1, 0)
        self.f = (self.t[1], -self.t[0])

    def p(self, u, y, d=0.0):
        return (self.a[0] + self.t[0] * u + self.f[0] * d, y, self.a[1] + self.t[1] * u + self.f[1] * d)

    def box(self, parts, group, mat, u0, u1, y0, y1, d0, d1):
        if u1 - u0 < 1e-4 or y1 - y0 < 1e-4 or d1 - d0 < 1e-4:
            return
        v = [self.p(u0, y0, d0), self.p(u1, y0, d0), self.p(u1, y1, d0), self.p(u0, y1, d0),
             self.p(u0, y0, d1), self.p(u1, y0, d1), self.p(u1, y1, d1), self.p(u0, y1, d1)]
        parts.hexa(group, mat, v)

    def quad(self, parts, group, mat, u0, u1, y0, y1, d):
        if u1 - u0 < 1e-4 or y1 - y0 < 1e-4:
            return
        parts.quad(group, mat, self.p(u0, y0, d), self.p(u0, y1, d), self.p(u1, y1, d), self.p(u1, y0, d))

    def wall(self, parts, group, wall_mat, u0, u1, y0, y1, d=0.0, openings=(), reveal=0.2, glass_mat=None,
             frame_mat=None, glass_d=None):
        """A wall quad set with rectangular openings; each opening is recessed with reveals and glazed."""
        openings = [o for o in openings if o[1] - o[0] > 0.05 and o[3] - o[2] > 0.05]
        ys = sorted({y0, y1, *(o[2] for o in openings), *(o[3] for o in openings)})
        ys = [y for y in ys if y0 - 1e-6 <= y <= y1 + 1e-6]
        for lo, hi in zip(ys, ys[1:]):
            if hi - lo < 1e-4:
                continue
            cover = sorted((o for o in openings if o[2] <= lo + 1e-6 and o[3] >= hi - 1e-6), key=lambda o: o[0])
            cursor = u0
            for o in cover:
                if o[0] > cursor:
                    self.quad(parts, group, wall_mat, cursor, o[0], lo, hi, d)
                cursor = max(cursor, o[1])
            if cursor < u1:
                self.quad(parts, group, wall_mat, cursor, u1, lo, hi, d)
        for ua, ub, ya, yb in openings:
            gd = d - reveal if glass_d is None else glass_d
            fm = frame_mat or wall_mat
            self.quad(parts, group, glass_mat or fm, ua, ub, ya, yb, gd)
            # Returns (left, right, sill, head).
            parts.quad(group, fm, self.p(ua, ya, d), self.p(ua, yb, d), self.p(ua, yb, gd), self.p(ua, ya, gd))
            parts.quad(group, fm, self.p(ub, ya, gd), self.p(ub, yb, gd), self.p(ub, yb, d), self.p(ub, ya, d))
            parts.quad(group, fm, self.p(ua, ya, gd), self.p(ub, ya, gd), self.p(ub, ya, d), self.p(ua, ya, d))
            parts.quad(group, fm, self.p(ua, yb, d), self.p(ub, yb, d), self.p(ub, yb, gd), self.p(ua, yb, gd))


def edges(ring):
    return [Edge(a, b) for a, b in zip(ring, ring[1:] + ring[:1]) if math.dist(a, b) > 0.02]


def inside(ring, p):
    x, z = p
    return sum((az > z) != (bz > z) and x < ax + (bx - ax) * (z - az) / (bz - az)
               for (ax, az), (bx, bz) in zip(ring, ring[1:] + ring[:1])) % 2 == 1


def triangulate(ring):
    """Ear clipping for a simple, positive-area (x, z) ring."""
    idx = list(range(len(ring)))
    tris = []

    def cross(a, b, c):
        return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])

    guard = 0
    while len(idx) > 3 and guard < 5000:
        guard += 1
        for k in range(len(idx)):
            i0, i1, i2 = idx[k - 1], idx[k], idx[(k + 1) % len(idx)]
            a, b, c = ring[i0], ring[i1], ring[i2]
            if cross(a, b, c) <= 1e-9:
                continue
            ok = True
            for j in idx:
                if j in (i0, i1, i2):
                    continue
                p = ring[j]
                if cross(a, b, p) >= -1e-9 and cross(b, c, p) >= -1e-9 and cross(c, a, p) >= -1e-9:
                    ok = False
                    break
            if ok:
                tris.append((i0, i1, i2))
                idx.pop(k)
                break
        else:
            break
    if len(idx) == 3:
        tris.append(tuple(idx))
    return tris


def flat(parts, group, mat, ring, y, up=True):
    for i, j, k in triangulate(ring):
        pts = [(ring[i][0], y, ring[i][1]), (ring[j][0], y, ring[j][1]), (ring[k][0], y, ring[k][1])]
        parts.face(group, mat, pts if up else pts[::-1])


def inset_ring(ring, amount):
    """Approximate inward offset of a convex-ish ring toward its centroid (used for roof wells and decks)."""
    cx = sum(p[0] for p in ring) / len(ring)
    cz = sum(p[1] for p in ring) / len(ring)
    out = []
    for x, z in ring:
        d = math.hypot(x - cx, z - cz) or 1
        out.append((x - (x - cx) / d * amount, z - (z - cz) / d * amount))
    return out


def stair_flight(parts, group, steel, tread, rail, start, direction, width, rise, run, steps, rail_h=1.0):
    """Open steel stair flight. start=(x, y, z) bottom nosing centre, direction=(dx, dz) unit vector up the flight."""
    dx, dz = direction
    nx, nz = -dz, dx
    w = width / 2
    for s in range(steps):
        x = start[0] + dx * run * s
        z = start[2] + dz * run * s
        y = start[1] + rise * (s + 1)
        parts.hexa(group, tread, [
            (x - nx * w, y - 0.05, z - nz * w), (x + nx * w, y - 0.05, z + nz * w),
            (x + nx * w + dx * run, y - 0.05, z + nz * w + dz * run), (x - nx * w + dx * run, y - 0.05, z - nz * w + dz * run),
            (x - nx * w, y, z - nz * w), (x + nx * w, y, z + nz * w),
            (x + nx * w + dx * run, y, z + nz * w + dz * run), (x - nx * w + dx * run, y, z - nz * w + dz * run)])
    top = (start[0] + dx * run * steps, start[1] + rise * steps, start[2] + dz * run * steps)
    for side in (-1, 1):
        a = (start[0] + nx * w * side, start[1] + 0.0, start[2] + nz * w * side)
        b = (top[0] + nx * w * side, top[1] - 0.05, top[2] + nz * w * side)
        parts.beam(group, steel, (a[0], a[1] - 0.15, a[2]), (b[0], b[1] - 0.15, b[2]), 0.14, 0.26)
        pa = (a[0] - dx * 0.0, a[1] + rail_h, a[2] - dz * 0.0)
        pb = (b[0], b[1] + rail_h, b[2])
        parts.beam(group, rail, pa, pb, 0.05)
        parts.beam(group, rail, (a[0], a[1] + rail_h * 0.5, a[2]), (b[0], b[1] + rail_h * 0.5, b[2]), 0.03)
        for k in range(0, steps + 1, 3):
            px = start[0] + dx * run * k + nx * w * side
            pz = start[2] + dz * run * k + nz * w * side
            py = start[1] + rise * k
            parts.beam(group, rail, (px, py, pz), (px, py + rail_h, pz), 0.04)
    return top


def floors_of(volume):
    fb = volume["floorBase"] if volume["floorBase"] > 0 else volume["grade"]
    n = max(1, volume["floors"])
    h = (volume["top"] - fb) / n
    return fb, [fb + h * k for k in range(n + 1)], h


def plinth(parts, group, mat, volume, ring_edges, top_y):
    """Ground-to-grade podium wall so floors above sloping ground never float."""
    if volume["floorBase"] > 0:
        return
    for e in ring_edges:
        e.quad(parts, group, mat, 0, e.L, volume["bottom"], top_y, 0)


def roof_deck(parts, volume, deck_y, mat, parapet_mat, parapet=0.9, rail=None):
    ring = volume["ring"]
    flat(parts, "roof deck " + volume["id"], mat, ring, deck_y, True)
    for e in edges(ring):
        e.box(parts, "roof parapet " + volume["id"], parapet_mat, 0, e.L, deck_y, volume["top"], -0.35, 0)
        e.box(parts, "roof parapet " + volume["id"], "Parapet cap", -0.02, e.L + 0.02, volume["top"], volume["top"] + 0.06, -0.42, 0.07)


def door_for_edge(volume, e):
    """Doors of the record that sit on this edge (within 0.25 m of the wall line)."""
    found = []
    for door in volume["doors"]:
        px, pz = door["x"] - e.a[0], door["z"] - e.a[1]
        u = px * e.t[0] + pz * e.t[1]
        d = px * e.f[0] + pz * e.f[1]
        if 0.5 < u < e.L - 0.5 and abs(d) < 0.6 and e.f[0] * door["nx"] + e.f[1] * door["nz"] > 0.9:
            found.append((u, door))
    return found


# --------------------------------------------------------------------------------------------------------------------
# Building A: Triton Administrative Services Building (Student Success)
# --------------------------------------------------------------------------------------------------------------------

def build_a_base(parts, v):
    ring = v["ring"]
    fb, levels, fh = floors_of(v)
    es = edges(ring)
    top = v["top"]
    name = v["id"]
    # Podium, black metal panels with panel joints and punched windows.
    for e in es:
        if e.L < 0.6:
            continue
        e.quad(parts, name + " plinth", "Dark concrete plinth", 0, e.L, v["bottom"], fb + 0.35, 0)
        e.box(parts, name + " panel base", "Panel joint", 0, e.L, fb + 0.35, top, -0.2, -0.02)
        doors = door_for_edge(v, e) if v["kind"] == "admin" else []
        if e.f[0] > 0.85 and e.L > 10 and abs(e.f[1]) < 0.3 and v["kind"] == "admin":
            lobby_wall(parts, name, e, fb, top, doors, v)
            continue
        # Panels 1.2 m wide, two rows per level, with alternating tone.
        bays = max(1, round(e.L / 1.2))
        pw = e.L / bays
        windows = [(k * 3.3 + 1.05, k * 3.3 + 2.35) for k in range(max(1, int(e.L // 3.3)))] if e.L > 6 else []
        for lvl in range(2):
            y0, y1 = levels[lvl] + (0.35 if lvl == 0 else 0), levels[lvl + 1] - (0.0 if lvl == 0 else 0.0)
            if lvl == 0:
                y0 = fb + 0.35
            for b in range(bays):
                u0, u1 = b * pw + 0.012, (b + 1) * pw - 0.012
                if any(w0 <= (u0 + u1) / 2 <= w1 for w0, w1 in windows) and lvl == 1:
                    continue
                mat = "Black metal panel" if (b + lvl) % 2 else "Black metal panel alt"
                ym = (y0 + y1) / 2
                e.quad(parts, name + " panels", mat, u0, u1, y0 + 0.012, ym - 0.012, -0.02)
                e.quad(parts, name + " panels", mat, u0, u1, ym + 0.012, y1 - 0.012, -0.02)
        for w0, w1 in windows:
            if w1 > e.L - 0.4:
                continue
            e.wall(parts, name + " windows", "Panel joint", w0, w1, levels[1] + 0.55, levels[1] + 1.95, -0.02,
                   [(w0, w1, levels[1] + 0.55, levels[1] + 1.95)], 0.16, "Curtain glass dark", "Dark window reveal")
        e.box(parts, name + " parapet", "Parapet cap", -0.02, e.L + 0.02, top, top + 0.07, -0.34, 0.06)
    flat(parts, name + " roof", "Roof dark membrane", ring, top, True)
    if v["kind"] == "admin":
        # Small mechanical enclosure on the east and west wing roofs.
        cx = sum(p[0] for p in ring) / len(ring)
        cz = sum(p[1] for p in ring) / len(ring)
        parts.box(name + " roof plant", "Equipment housing", cx - 2.6, cx + 2.6, top, top + 1.5, cz - 1.8, cz + 1.8)
        for k in range(4):
            parts.box(name + " roof plant", "Louvre grille", cx - 2.4 + k * 1.25, cx - 1.4 + k * 1.25, top + 0.2, top + 1.2, cz - 1.86, cz - 1.8)


def lobby_wall(parts, name, e, fb, top, doors, v):
    """Dark glazed lobby wall facing the passage, with glass entrance doors and a canopy."""
    h = top - fb
    inset = 0.35
    e.box(parts, name + " lobby plinth", "Dark concrete plinth", 0, e.L, fb, fb + 0.45, -inset, 0)
    bays = max(1, round(e.L / 1.5))
    bw = e.L / bays
    for b in range(bays):
        e.quad(parts, name + " lobby glass", "Glass lobby", b * bw, (b + 1) * bw, fb + 0.45, top - 0.5, -inset)
        e.box(parts, name + " lobby mullions", "Aluminium mullion", b * bw - 0.035, b * bw + 0.035, fb + 0.45, top - 0.5, -inset - 0.05, 0.04)
    e.box(parts, name + " lobby transom", "Aluminium mullion", 0, e.L, fb + 3.0, fb + 3.12, -inset - 0.05, 0.04)
    e.box(parts, name + " lobby head", "Spandrel charcoal", 0, e.L, top - 0.5, top, -inset - 0.1, 0.02)
    for u, door in doors:
        e.box(parts, name + " entrance canopy", "Spandrel charcoal", u - 2.6, u + 2.6, fb + 3.2, fb + 3.55, -inset, 1.35)
        e.box(parts, name + " entrance canopy", "Wood soffit", u - 2.5, u + 2.5, fb + 3.14, fb + 3.2, -inset, 1.3)
        e.box(parts, name + " door frames", "Aluminium mullion", u - 1.25, u + 1.25, fb + 0.45, fb + 2.55, -inset - 0.07, 0.05)
        e.quad(parts, name + " door glass", "Glass lobby", u - 1.2, u + 1.2, fb + 0.5, fb + 2.5, -inset - 0.1)
        e.box(parts, name + " door frames", "Steel rail", u - 0.03, u + 0.03, fb + 0.5, fb + 2.5, -inset - 0.1, 0.0)
        for s in (-0.9, 0.9):
            e.box(parts, name + " door handles", "Galvanized steel", u + s - 0.02, u + s + 0.02, fb + 1.0, fb + 1.5, 0.0, 0.05)


def build_a_upper(parts, v):
    ring = v["ring"]
    fb, levels, fh = floors_of(v)
    top = v["top"]
    name = v["id"]
    es = edges(ring)
    deck = top - 0.55
    flat(parts, name + " soffit", "Concrete soffit", ring, fb, False)
    flat(parts, name + " roof", "Roof membrane", ring, deck, True)
    for e in es:
        if e.L < 0.8:
            continue
        # Soffit edge band and slab edge at each floor.
        for k in range(len(levels) - 1):
            lo = levels[k]
            hi = levels[k + 1]
            e.box(parts, name + " floor bands", "Spandrel charcoal", 0, e.L, lo, lo + 0.62, -0.28, 0.0)
        bays = max(1, round(e.L / 1.5))
        bw = e.L / bays
        glass = "Curtain glass teal" if e.f[1] > 0 else "Curtain glass blue"
        for k in range(len(levels) - 1):
            lo, hi = levels[k] + 0.62, levels[k + 1]
            e.quad(parts, name + " curtain glass", glass, 0, e.L, lo, hi, -0.2)
            for b in range(bays + 1):
                u = b * bw
                e.box(parts, name + " mullions", "Aluminium mullion", max(0, u - 0.035), min(e.L, u + 0.035), lo, hi, -0.25, 0.04)
            # Warm interior glow behind alternate bays reads as lit offices.
            for b in range(0, bays, 3):
                e.quad(parts, name + " lit bays", "Glass lit warm", b * bw + 0.05, b * bw + bw - 0.05, lo + 0.9, hi - 0.35, -0.19)
        # Horizontal sun blades at every floor top, 0.9 m deep, with end plates and brackets (photo-fitted).
        if e.L > 4:
            for k in range(1, len(levels)):
                y = levels[k] - 0.02
                e.box(parts, name + " sun blades", "Sun blade", 0.15, e.L - 0.15, y - 0.05, y, 0.04, 0.95)
                e.box(parts, name + " sun blades", "Sun blade", 0.15, e.L - 0.15, y - 0.16, y - 0.05, 0.82, 0.95)
                for b in range(bays + 1):
                    u = b * bw
                    e.box(parts, name + " blade brackets", "Aluminium mullion", max(0.15, u - 0.025), min(e.L - 0.15, u + 0.025), y - 0.14, y - 0.05, 0.04, 0.82)
        e.box(parts, name + " roof edge", "Parapet cap", -0.04, e.L + 0.04, top - 0.55, top, -0.3, 0.12)
        e.box(parts, name + " roof edge", "Parapet cap", -0.04, e.L + 0.04, top, top + 0.05, -0.3, 0.12)
        if e.L > 5:
            posts = max(2, round(e.L / 2.4))
            e.box(parts, name + " roof guard", "Glass guardrail", 0.1, e.L - 0.1, top + 0.1, top + 1.1, -0.06, -0.04)
            for p in range(posts + 1):
                u = p * e.L / posts
                e.box(parts, name + " roof guard posts", "Steel rail", max(0, u - 0.025), min(e.L, u + 0.025), top, top + 1.15, -0.08, -0.03)
    # Building name on the south glass at the second glass floor, and the street number.
    south = max((e for e in es if e.f[1] > 0.9 and e.L > 20), key=lambda e: e.L, default=None)
    if south:
        mid = south.p(south.L * 0.28, levels[1] + 1.35, 0.1)
        parts.lettering(name + " lettering", "TRITON ADMINISTRATIVE SERVICES BUILDING", mid, south.f, 25.5, 0.62, "White lettering")
        parts.lettering(name + " number", "9500", south.p(south.L - 4.4, levels[2] + 1.1, 0.1), south.f, 3.0, 0.65, "White lettering")
    # Roof plant: two louvred penthouses and a screened cooling-tower platform.
    cx = sum(p[0] for p in ring) / len(ring)
    cz = sum(p[1] for p in ring) / len(ring)
    for ox, oz, w, d in ((-14, -2.5, 6.5, 4.2), (13, 3.0, 5.0, 4.0)):
        x, z = cx + ox, cz + oz
        if inside(ring, (x - w / 2 - 1, z - d / 2 - 1)) and inside(ring, (x + w / 2 + 1, z + d / 2 + 1)):
            parts.box(name + " penthouses", "Equipment housing", x - w / 2, x + w / 2, deck, top + 0.9, z - d / 2, z + d / 2)
            for k in range(6):
                parts.box(name + " penthouse louvres", "Louvre grille", x - w / 2 + 0.4 + k * (w - 0.8) / 6, x - w / 2 + 0.4 + (k + 0.7) * (w - 0.8) / 6,
                          deck + 0.6, top + 0.5, z + d / 2, z + d / 2 + 0.05)


def build_a_columns(parts, v):
    if v.get("kind") == "canopy":
        cx = sum(p[0] for p in v["ring"]) / 4
        cz = sum(p[1] for p in v["ring"]) / 4
        h = v["radius"]
        parts.box(v["id"] + " pergola columns", "Pergola cream steel", cx - h, cx + h, v["bottom"] - 0.3, v["top"], cz - h, cz + h)
        return
    r = v["radius"]
    cx = sum(p[0] for p in v["ring"]) / 4
    cz = sum(p[1] for p in v["ring"]) / 4
    parts.cylinder("A pilotis", "Cream concrete column", cx, cz, v["bottom"] - 0.3, v["top"], r, 14, cap=False)
    parts.cylinder("A pilotis caps", "Concrete soffit", cx, cz, v["top"] - 0.35, v["top"], r + 0.09, 14, cap=True)


# --------------------------------------------------------------------------------------------------------------------
# Building B: Triton Health and Wellness Building (cream concrete frame)
# --------------------------------------------------------------------------------------------------------------------

def build_b(parts, v):
    ring = v["ring"]
    fb, levels, fh = floors_of(v)
    top = v["top"]
    name = v["id"]
    es = edges(ring)
    deck = top - 0.7
    flat(parts, name + " roof", "Roof dark membrane", ring, deck, True)
    door_edges = {id(e): door_for_edge(v, e) for e in es}
    for e in es:
        if e.L < 0.5:
            continue
        e.quad(parts, name + " plinth", "Dark concrete plinth", 0, e.L, v["bottom"], fb + 0.3, 0)
        if e.L < 3.2:
            e.box(parts, name + " service stub", "Cream board concrete", 0, e.L, fb, top, -0.5, 0)
            continue
        plaza = e.f[0] > 0.6 and e.L > 8
        count = max(2, round(e.L / 6.8))
        spacing = e.L / count
        # Frame: columns and floor beams, projecting outward of the glazing plane.
        glass_d = -1.9
        for k in range(count + 1):
            u = k * spacing
            e.box(parts, name + " frame columns", "Cream concrete column", max(0, u - 0.36), min(e.L, u + 0.36), v["bottom"], top, -0.78, 0)
        for k in range(len(levels)):
            y = levels[k] if k < len(levels) - 1 else top
            if k == 0:
                continue
            e.box(parts, name + " frame beams", "Cream board concrete", 0, e.L, y - 0.62, y, -0.92, 0.0)
        e.box(parts, name + " frame beams", "Cream board concrete", 0, e.L, fb + 0.3, fb + 0.7, -0.5, 0)
        # Glazing: floors 1..N, black mullions every ~1.7 m, open terrace on the top floor in alternate plaza bays.
        for k in range(len(levels) - 1):
            lo = levels[k] + (0.7 if k == 0 else 0.0)
            hi = levels[k + 1] - 0.62
            for b in range(count):
                u0, u1 = b * spacing + 0.36, (b + 1) * spacing - 0.36
                open_bay = plaza and k == len(levels) - 2 and b % 2 == 0
                if open_bay:
                    # Open roof-terrace bay: guard rail and diagonal braces only.
                    e.box(parts, name + " terrace guards", "Glass guardrail", u0, u1, lo + 0.15, lo + 1.2, -0.6, -0.55)
                    e.box(parts, name + " terrace guards", "Steel rail", u0, u1, lo + 1.18, lo + 1.24, -0.62, -0.53)
                    for s in (-1, 1):
                        cu = b * spacing if s > 0 else (b + 1) * spacing
                        a = e.p(cu + (0.36 if s > 0 else -0.36), lo + 0.2, -0.4)
                        c = e.p(cu + (2.2 if s > 0 else -2.2), hi - 0.1, -0.4)
                        parts.beam(name + " frame braces", "Cream concrete column", a, c, 0.34, 0.5)
                    continue
                glass_bays = max(1, round((u1 - u0) / 1.7))
                gw = (u1 - u0) / glass_bays
                e.quad(parts, name + " glazing", "Curtain glass blue" if k % 2 else "Curtain glass dark", u0, u1, lo, hi, glass_d)
                for g in range(glass_bays + 1):
                    e.box(parts, name + " glazing mullions", "Aluminium mullion", u0 + g * gw - 0.03, u0 + g * gw + 0.03, lo, hi, glass_d - 0.05, glass_d + 0.08)
                e.box(parts, name + " glazing mullions", "Aluminium mullion", u0, u1, hi - 0.1, hi, glass_d - 0.05, glass_d + 0.08)
                # Floor slab edge visible behind the frame and a lit interior band.
                e.box(parts, name + " floor slabs", "Concrete soffit", u0, u1, levels[k] - 0.05 + (0.0 if k else 0.7), levels[k] + 0.25 + (0.0 if k else 0.7), glass_d, glass_d + 1.5)
        # Roof edge: silver perforated screen with horizontal rails, PV rows behind.
        e.box(parts, name + " roof screen", "Silver mesh screen", 0.3, e.L - 0.3, deck, top + 0.9, -0.5, -0.44)
        for r in range(5):
            y = deck + 0.2 + r * 0.26
            e.box(parts, name + " roof screen rails", "Steel rail", 0.28, e.L - 0.28, y, y + 0.04, -0.52, -0.42)
        if plaza:
            # LED mural screens hung in front of the frame (photo-fitted: health-wellness-building.jpg).
            bays_for_screens = [0, 2] if count >= 3 else [0]
            for idx, b in enumerate(bays_for_screens):
                u0, u1 = b * spacing + 0.9, (b + 1) * spacing - 0.9
                y0, y1 = levels[1] + 0.55, levels[1] + 3.75
                e.box(parts, name + " LED screens", "LED screen peach" if idx == 0 else "LED screen teal", u0, u1, y0, y1, 0.02, 0.32)
                # Painted discs reading as the abstract artwork.
                mid = (u0 + u1) / 2
                for off, rad, mat in ((-0.9, 0.95, "LED disc peach"), (0.9, 0.7, "LED disc teal")) if idx == 0 else ((0.7, 0.9, "LED disc butter"), (-0.8, 1.0, "LED disc teal")):
                    ring_pts = [e.p(mid + off + rad * math.cos(a * math.tau / 20), (y0 + y1) / 2 + rad * math.sin(a * math.tau / 20) * 1.0, 0.35) for a in range(20)]
                    parts.face(name + " LED art", mat, ring_pts[::-1])
            # Open steel stairs within bays, floor 1 -> 3, dog-leg.
            for b in range(1, count, 2):
                u0 = b * spacing + 0.9
                rise = fh / 14
                start = e.p(u0, levels[1] + 0.0, -1.5)
                stair_flight(parts, name + " frame stairs", "Galvanized steel", "Stair tread", "Steel rail", start,
                             e.t, 1.5, rise, 0.28, 14)
                start2 = e.p(u0 + 14 * 0.28 + 0.2, levels[2], -1.5)
                stair_flight(parts, name + " frame stairs", "Galvanized steel", "Stair tread", "Steel rail", start2,
                             (-e.t[0], -e.t[1]), 1.5, rise, 0.28, 14)
        for u, door in door_edges[id(e)]:
            e.box(parts, name + " entrance recess", "Wood soffit", u - 3.2, u + 3.2, fb + 3.3, fb + 3.38, -2.6, 0.0)
            e.quad(parts, name + " entrance glass", "Glass lobby", u - 2.4, u + 2.4, fb + 0.35, fb + 3.25, -2.6)
            for s in (-2.4, -1.2, 0, 1.2, 2.4):
                e.box(parts, name + " entrance mullions", "Aluminium mullion", u + s - 0.035, u + s + 0.035, fb + 0.35, fb + 3.25, -2.65, -2.5)
            e.box(parts, name + " entrance sign beam", "Cream board concrete", u - 4.5, u + 4.5, fb + 3.38, fb + 4.55, -0.9, 0.0)
            parts.lettering(name + " lettering", "UC San Diego Health", e.p(u + 0.0, fb + 3.95, 0.02), e.f, 6.4, 0.46, "Health lettering")
            e.box(parts, name + " door pulls", "Galvanized steel", u - 0.04, u + 0.04, fb + 1.0, fb + 1.45, -2.58, -2.52)
    # Roof PV rows (photo-fitted: dark panels on the roof).
    cx = sum(p[0] for p in ring) / len(ring)
    cz = sum(p[1] for p in ring) / len(ring)
    for k in range(4):
        x, z = cx - 5 + k * 3.4, cz - 12
        if inside(ring, (x - 1.2, z - 4)) and inside(ring, (x + 1.2, z + 4)):
            a, b = (x - 1.3, deck + 0.6, z - 4), (x + 1.3, deck + 0.6, z - 4)
            c, d = (x + 1.3, deck + 1.1, z + 4), (x - 1.3, deck + 1.1, z + 4)
            parts.quad(name + " PV", "Solar panel", a, b, c, d)
            parts.beam(name + " PV legs", "Solar frame", (x - 1.2, deck, z - 4), (x - 1.2, deck + 0.6, z - 4), 0.06)
            parts.beam(name + " PV legs", "Solar frame", (x + 1.2, deck, z + 4), (x + 1.2, deck + 1.1, z + 4), 0.06)
    parts.box(name + " roof plant", "Equipment housing", cx + 2, cx + 7, deck, deck + 2.2, cz + 8, cz + 12)


# --------------------------------------------------------------------------------------------------------------------
# Building C: Triton Alumni and Welcome Center (cylinder with mesh veil)
# --------------------------------------------------------------------------------------------------------------------

def trident_polygons():
    """Trident graphic in metres (u across, v up), tilted like the plaza LED display."""
    def rot(points, a):
        c, s = math.cos(a), math.sin(a)
        return [(x * c - y * s, x * s + y * c) for x, y in points]
    shaft = [(-0.28, -4.6), (0.28, -4.6), (0.28, 3.2), (-0.28, 3.2)]
    cross = [(-1.6, 0.9), (1.6, 0.9), (1.6, 1.45), (-1.6, 1.45)]
    def prong(x, tall):
        tip = 3.2 + tall
        return [(x - 0.28, 2.2), (x + 0.28, 2.2), (x + 0.28, tip - 0.7), (x + 0.85, tip - 0.7), (x, tip + 0.5), (x - 0.85, tip - 0.7), (x - 0.28, tip - 0.7)]
    pieces = [shaft, cross, prong(-1.4, 0.0), prong(0.0, 0.7), prong(1.4, 0.0)]
    return [rot(p, -0.55) for p in pieces]


def build_c(parts, v):
    ring = v["ring"]
    fb, levels, fh = floors_of(v)
    top = v["top"]
    name = v["id"]
    cx = sum(p[0] for p in ring) / len(ring)
    cz = sum(p[1] for p in ring) / len(ring)
    r = sum(math.hypot(x - cx, z - cz) for x, z in ring) / len(ring)
    door = v["doors"][0] if v["doors"] else None
    sides = 72

    def ring_radius(a):
        best = 99.0
        dx, dz = math.cos(a), math.sin(a)
        for (ax, az), (bx, bz) in zip(ring, ring[1:] + ring[:1]):
            ex, ez = bx - ax, bz - az
            den = dx * ez - dz * ex
            if abs(den) < 1e-9:
                continue
            t = ((ax - cx) * ez - (az - cz) * ex) / den
            u = ((ax - cx) * dz - (az - cz) * dx) / den
            if t > 0 and 0 <= u <= 1:
                best = min(best, t)
        return best

    radii = {}

    def pt(a, rad, y, over=-0.08):
        key = round(a, 3)
        if key not in radii:
            radii[key] = ring_radius(a)
        return (cx + min(rad, radii[key] + over) * math.cos(a), y, cz + min(rad, radii[key] + over) * math.sin(a))
    # Angles: +z is south, so a = pi/2 faces the plaza. The mesh veil covers the south, east and north arcs;
    # the dark core and the free-standing blade take the west (photo-fitted: tc-news-gateway.jpg, TAWC_large_crop.jpg).
    veil0, veil1 = math.radians(-70), math.radians(215)
    blade0, blade1 = math.radians(150), math.radians(250)
    deck = top - 0.4
    # Dark core drum.
    core_r = r - 1.3
    for k in range(sides):
        a0, a1 = k * math.tau / sides, (k + 1) * math.tau / sides
        am = (a0 + a1) / 2
        veiled = veil0 <= ((am + math.pi) % math.tau) - math.pi <= veil1 or True
        south = math.sin(am) > 0.2 and abs(math.cos(am)) < 0.9
        # Ground floor: glazed lobby ring between columns.
        parts.quad(name + " lobby glass", "Glass lobby", pt(a0, core_r + 0.4, v["bottom"]), pt(a0, core_r + 0.4, fb + 4.2),
                   pt(a1, core_r + 0.4, fb + 4.2), pt(a1, core_r + 0.4, v["bottom"]))
        west = math.cos(am) < -0.35
        mat = "Drum core" if west else "Drum glass"
        for lvl in range(1, 6):
            lo = fb + 4.2 + (lvl - 1) * (top - fb - 4.2 - 0.6) / 5
            hi = lo + (top - fb - 4.2 - 0.6) / 5
            parts.quad(name + " drum", mat, pt(a0, core_r, lo + 0.45), pt(a0, core_r, hi), pt(a1, core_r, hi), pt(a1, core_r, lo + 0.45))
            if k % 3 == 0 and not west:
                parts.box(name + " drum mullions", "Aluminium mullion", cx + core_r * math.cos(a0) - 0.03, cx + core_r * math.cos(a0) + 0.03,
                          lo + 0.45, hi, cz + core_r * math.sin(a0) - 0.03, cz + core_r * math.sin(a0) + 0.03)
    # Floor slab edges and balcony rings, upper terrace guard.
    for lvl in range(1, 7):
        y = fb + 4.2 + (lvl - 1) * (top - fb - 4.2 - 0.6) / 5 if lvl < 6 else top - 0.15
        y = min(y, top - 0.15)
        for k in range(sides):
            a0, a1 = k * math.tau / sides, (k + 1) * math.tau / sides
            parts.quad(name + " slab edges", "Dark core cap", pt(a0, core_r + 0.55, y), pt(a0, core_r + 0.55, y + 0.5), pt(a1, core_r + 0.55, y + 0.5), pt(a1, core_r + 0.55, y))
            parts.face(name + " slab tops", "Concrete soffit", [pt(a0, core_r + 0.55, y + 0.5), pt(a1, core_r + 0.55, y + 0.5), pt(a1, core_r - 1.6, y + 0.5), pt(a0, core_r - 1.6, y + 0.5)])
    # Roof cap: dark disc, canted.
    for k in range(sides):
        a0, a1 = k * math.tau / sides, (k + 1) * math.tau / sides
        h0 = top - 0.4 + 0.9 * (math.cos(a0 - 0.4) * 0.5 + 0.5)
        h1 = top - 0.4 + 0.9 * (math.cos(a1 - 0.4) * 0.5 + 0.5)
        parts.face(name + " roof cap", "Dark core cap", [(cx, top + 0.1, cz), pt(a0, core_r + 0.6, h0), pt(a1, core_r + 0.6, h1)])
        parts.quad(name + " roof cap", "Dark core cap", pt(a0, core_r + 0.6, top - 0.5), pt(a0, core_r + 0.6, h0), pt(a1, core_r + 0.6, h1), pt(a1, core_r + 0.6, top - 0.5))
    # Ground floor columns and canopy slab.
    for k in range(14):
        a = k * math.tau / 14
        px, _, pz = pt(a, core_r + 1.1, 0, -0.35)
        parts.cylinder(name + " ground columns", "Cream concrete column", px, pz, v["bottom"] - 0.3, fb + 4.2, 0.22, 10, cap=False)
    # Steel mesh veil: translucent skin, vertical rods and floor hoops.
    rods = 90
    for k in range(rods):
        a = veil0 + (veil1 - veil0) * k / (rods - 1)
        parts.beam(name + " veil rods", "Veil rod", pt(a, r, fb + 4.0), pt(a, r, top + 0.7), 0.07)
    steps = 56
    for k in range(steps):
        a0 = veil0 + (veil1 - veil0) * k / steps
        a1 = veil0 + (veil1 - veil0) * (k + 1) / steps
        parts.quad(name + " veil mesh", "Veil mesh", pt(a0, r, fb + 4.0), pt(a0, r, top + 0.7), pt(a1, r, top + 0.7), pt(a1, r, fb + 4.0))
        for y in [fb + 4.0 + i * (top + 0.7 - fb - 4.0) / 6 for i in range(7)]:
            parts.beam(name + " veil hoops", "Veil rod", pt(a0, r, y), pt(a1, r, y), 0.09, 0.07)
    # Light bars: thin emissive verticals every ~9 degrees on the plaza side.
    for k in range(18):
        a = math.radians(-60) + math.radians(9.5) * k
        if 62 < math.degrees(a) % 360 < 106:
            continue
        parts.beam(name + " light bars", "Light bar", pt(a, r + 0.1, fb + 4.4), pt(a, r + 0.1, top + 0.4), 0.05)
    # Free-standing west blade wall (bronze mesh), taller than the drum.
    blade_steps = 18
    for k in range(blade_steps):
        a0 = blade0 + (blade1 - blade0) * k / blade_steps
        a1 = blade0 + (blade1 - blade0) * (k + 1) / blade_steps
        for rad in (r + 0.5, r + 0.62):
            parts.quad(name + " west blade", "Blade bronze", pt(a0, rad, fb + 2.2, 1.2), pt(a0, rad, top + 1.3, 1.2), pt(a1, rad, top + 1.3, 1.2), pt(a1, rad, fb + 2.2, 1.2))
        parts.quad(name + " west blade edge", "Blade bronze", pt(a0, r + 0.5, top + 1.3, 1.2), pt(a0, r + 0.62, top + 1.3, 1.2), pt(a1, r + 0.62, top + 1.3, 1.2), pt(a1, r + 0.5, top + 1.3, 1.2))
        if k % 2 == 0:
            parts.beam(name + " blade ribs", "Veil rod", pt(a0, r + 0.55, fb + 2.2, 1.2), pt(a0, r + 0.55, top + 1.3, 1.2), 0.09)
    # Trident LED graphic on the south-south-east veil, wrapped onto the cylinder (blue fill, gold outline).
    centre_angle = math.radians(48)
    base = fb + 4.0 + (top - fb - 4.0) * 0.43
    for idx, poly in enumerate(trident_polygons()):
        for rad, mat, grow in ((r + 0.16, "Trident blue", 0.0), (r + 0.14, "Trident gold", 0.22)):
            xs = [p[0] for p in poly]
            ys = [p[1] for p in poly]
            gx, gy = sum(xs) / len(xs), sum(ys) / len(ys)
            wrapped = []
            for x, y in poly:
                gx2, gy2 = x + (x - gx) * grow / max(0.5, abs(x - gx) + abs(y - gy) + 0.5), y + (y - gy) * grow / max(0.5, abs(x - gx) + abs(y - gy) + 0.5)
                a = centre_angle - gx2 / rad
                wrapped.append(pt(a, rad, base + gy2))
            parts.face(name + " trident", mat, wrapped)
            parts.face(name + " trident", mat, wrapped[::-1])
    # Sixth-floor terrace guard behind the veil.
    for k in range(sides):
        a0, a1 = k * math.tau / sides, (k + 1) * math.tau / sides
        if k % 2 == 0:
            parts.box(name + " terrace rail posts", "Steel rail", cx + (core_r + 0.5) * math.cos(a0) - 0.02, cx + (core_r + 0.5) * math.cos(a0) + 0.02,
                      top - 0.1, top + 1.0, cz + (core_r + 0.5) * math.sin(a0) - 0.02, cz + (core_r + 0.5) * math.sin(a0) + 0.02)
        parts.beam(name + " terrace rail", "Steel rail", pt(a0, core_r + 0.5, top + 1.0), pt(a1, core_r + 0.5, top + 1.0), 0.04)
    # Entrance canopy and doors at the surveyed door.
    if door:
        a = math.atan2(door["nz"], door["nx"])
        for off in (-0.16, 0.0, 0.16):
            parts.beam(name + " entrance frame", "Aluminium mullion", pt(a + off, core_r + 0.45, fb), pt(a + off, core_r + 0.45, fb + 2.6), 0.07)
        parts.beam(name + " entrance canopy", "Dark core cap", pt(a - 0.28, core_r + 1.6, fb + 3.6), pt(a + 0.28, core_r + 1.6, fb + 3.6), 0.3, 0.5)
    # Exterior black steel stair winding up the west blade (rendering-fit, unverified as built).
    for k in range(5):
        a = math.radians(205 - k * 6)
        y = fb + 4.2 + k * 2.2
        start = pt(a, r + 0.1, y)
        direction = (-math.sin(a), math.cos(a))
        stair_flight(parts, name + " west stair", "Steel rail", "Stair tread", "Steel rail", start, direction, 1.2, 0.17, 0.27, 12, 1.0)


# --------------------------------------------------------------------------------------------------------------------
# Building D: Strauss gallery, Jacobs Celebration Hall, slate block, parking structure, solar canopy
# --------------------------------------------------------------------------------------------------------------------

def silver_panels(parts, group, e, y0, y1, d=0.0):
    e.box(parts, group + " joints", "Panel joint", 0, e.L, y0, y1, -0.2, -0.02)
    cols = max(1, round(e.L / 1.5))
    pw = e.L / cols
    rows = max(1, round((y1 - y0) / 3.0))
    ph = (y1 - y0) / rows
    mats = ("Silver panel A", "Silver panel B", "Silver panel C")
    for r in range(rows):
        for c in range(cols):
            e.quad(parts, group, mats[(c * 7 + r * 3) % 3], c * pw + 0.011, (c + 1) * pw - 0.011, y0 + r * ph + 0.011, y0 + (r + 1) * ph - 0.011, d)


def build_strauss(parts, v):
    ring = v["ring"]
    fb, levels, fh = floors_of(v)
    top = v["top"]
    name = v["id"]
    es = edges(ring)
    deck = top - 0.5
    flat(parts, name + " roof", "Roof membrane", ring, deck, True)
    # The south side borders the Hall; only the exposed faces are clad.
    for e in es:
        if e.L < 0.5:
            continue
        e.quad(parts, name + " plinth", "Dark concrete plinth", 0, e.L, v["bottom"], fb + 0.35, 0)
        mid = e.p(e.L / 2, 0, 0)
        shared = e.f[1] > 0.6 and mid[2] > 321 and e.L > 20  # south face against the Hall
        if shared:
            e.box(parts, name + " party wall", "Slate panel", 0, e.L, fb + 0.35, top, -0.3, 0)
            continue
        base = fb + 4.4
        glazing_u = (e.L * 0.18, e.L * 0.82) if e.L > 25 and e.f[1] < -0.5 else None
        # Ground-floor glazed lobby recess under the silver cube (photo-fitted: today-Strauss-corner-2000.jpg).
        if glazing_u and True:
            u0, u1 = glazing_u
            e.box(parts, name + " lobby recess", "Dark concrete plinth", u0, u1, base - 0.5, base, -3.0, 0.0)
            e.quad(parts, name + " lobby glazing", "Strauss glazing", u0, u1, fb + 0.35, base - 0.5, -3.0)
            for k in range(int((u1 - u0) / 1.8) + 1):
                e.box(parts, name + " lobby mullions", "Aluminium mullion", u0 + k * 1.8 - 0.04, u0 + k * 1.8 + 0.04, fb + 0.35, base - 0.5, -3.05, -2.9)
            silver_panels(parts, name + " panels", e, base, top - 0.0, 0.0)
            e.box(parts, name + " panels left", "Panel joint", 0, u0, fb + 0.35, base, -0.2, -0.02)
            silver_panels_partial(parts, name + " panels", e, fb + 0.35, base, 0, u0)
            silver_panels_partial(parts, name + " panels", e, fb + 0.35, base, u1, e.L)
        else:
            silver_panels(parts, name + " panels", e, fb + 0.35, top, 0.0)
        e.box(parts, name + " coping", "Parapet cap", -0.03, e.L + 0.03, top, top + 0.07, -0.28, 0.05)
        if e.L > 12 and (abs(e.f[0]) > 0.5 or e.f[1] < -0.5):
            parts.lettering(name + " STRAUSS", "STRAUSS", e.p(e.L * 0.5, fb + (top - fb) * 0.72, 0.06), e.f, min(14.0, e.L * 0.55), 1.35, "Teal lettering")
    # Address numeral and gallery name over the lobby (photo-fitted).
    north = max((e for e in es if e.f[1] < -0.8), key=lambda e: e.L, default=None)
    if north:
        parts.lettering(name + " name", "THE STRAUSS FAMILY GALLERY", north.p(north.L * 0.5, fb + 3.3, 0.06), north.f, 9.0, 0.34, "Teal lettering")
        parts.lettering(name + " number", "9560", north.p(north.L * 0.78, top - 1.0, 0.06), north.f, 3.5, 0.5, "Teal lettering")
    cx = sum(p[0] for p in ring) / len(ring)
    cz = sum(p[1] for p in ring) / len(ring)
    parts.box(name + " roof plant", "Equipment housing", cx - 9, cx - 3, deck, deck + 1.8, cz - 6, cz - 1)
    parts.box(name + " roof plant", "Equipment housing", cx + 3, cx + 8, deck, deck + 1.6, cz - 3, cz + 2)
    for k in range(7):
        parts.box(name + " roof plant louvres", "Louvre grille", cx - 8.6 + k * 0.8, cx - 8.0 + k * 0.8, deck + 0.3, deck + 1.6, cz - 1.0, cz - 0.95)


def silver_panels_partial(parts, group, e, y0, y1, u0, u1):
    cols = max(1, round((u1 - u0) / 1.5))
    pw = (u1 - u0) / cols
    mats = ("Silver panel A", "Silver panel B", "Silver panel C")
    for c in range(cols):
        e.quad(parts, group, mats[(c * 5) % 3], u0 + c * pw + 0.011, u0 + (c + 1) * pw - 0.011, y0 + 0.011, y1 - 0.011, 0.0)


def build_hall(parts, v):
    ring = v["ring"]
    fb, levels, fh = floors_of(v)
    top = v["top"]
    name = v["id"]
    es = edges(ring)
    deck = top - 0.5
    flat(parts, name + " roof", "Roof dark membrane", ring, deck, True)
    for e in es:
        if e.L < 0.5:
            continue
        e.quad(parts, name + " plinth", "Dark concrete plinth", 0, e.L, v["bottom"], fb + 0.3, 0)
        mid = e.p(e.L / 2, 0, 0)
        facing_plaza = e.f[0] < -0.9 and e.L > 8
        shared = (e.f[1] < -0.6 and e.L > 12) or (e.f[0] > 0.6 and e.L > 8 and mid[0] > 213)
        doors = door_for_edge(v, e)
        if shared:
            e.box(parts, name + " party wall", "Tan stone band", 0, e.L, fb + 0.3, top, -0.3, 0)
            continue
        if facing_plaza:
            # Stone piers every 4.2 m, full-height louvred glass between, tan stone fascia on top (photo-fitted).
            piers = max(2, round(e.L / 4.2))
            pw = e.L / piers
            glass_top = top - 2.0
            for k in range(piers + 1):
                u = k * pw
                e.box(parts, name + " piers", "Tan stone panel alt", max(0, u - 0.32), min(e.L, u + 0.32), fb + 0.3, top, -0.5, 0.18)
            for k in range(piers):
                u0, u1 = k * pw + 0.32, (k + 1) * pw - 0.32
                e.quad(parts, name + " glazing", "Hall glazing", u0, u1, fb + 0.3, glass_top, -0.55)
                for m in range(1, 4):
                    um = u0 + (u1 - u0) * m / 4
                    e.box(parts, name + " glazing mullions", "Aluminium mullion", um - 0.03, um + 0.03, fb + 0.3, glass_top, -0.6, -0.4)
                e.box(parts, name + " glazing transom", "Aluminium mullion", u0, u1, glass_top * 0 + fb + 3.1, fb + 3.18, -0.6, -0.4)
                # Horizontal louvre blades outside the upper glass.
                for b in range(int((glass_top - (fb + 3.2)) / 0.28)):
                    y = fb + 3.25 + b * 0.28
                    e.box(parts, name + " louvres", "Hall louvre", u0, u1, y, y + 0.1, -0.12, 0.14)
            e.box(parts, name + " fascia", "Tan stone band", 0, e.L, glass_top, top, -0.5, 0.18)
            e.box(parts, name + " coping", "Parapet cap", -0.03, e.L + 0.03, top, top + 0.07, -0.55, 0.22)
            for u, door in doors:
                e.box(parts, name + " door frames", "Aluminium mullion", u - 1.5, u + 1.5, fb + 0.3, fb + 2.6, -0.62, -0.5)
                e.quad(parts, name + " door glass", "Strauss glazing", u - 1.4, u + 1.4, fb + 0.35, fb + 2.55, -0.64)
                e.box(parts, name + " door frames", "Aluminium mullion", u - 0.04, u + 0.04, fb + 0.35, fb + 2.55, -0.66, -0.5)
            # Lettering on the glass (photo-fitted: jacobs-celebration-hall.jpg, hidden behind the pergola in most views).
            parts.lettering(name + " sign", "JOAN AND IRWIN JACOBS CELEBRATION HALL", e.p(e.L * 0.5, fb + 3.9, -0.5), e.f, 15.0, 0.42, "White lettering")
        else:
            e.box(parts, name + " back panels", "Tan stone panel", 0, e.L, fb + 0.3, top, -0.3, 0)
            for k in range(int(e.L / 2.1)):
                e.box(parts, name + " back joints", "Panel joint", k * 2.1 - 0.012, k * 2.1 + 0.012, fb + 0.3, top, 0.0, 0.01)
    # Roof terrace glass guard with steel posts, mechanical louvre screen.
    for e in es:
        if e.L > 4:
            e.box(parts, name + " roof guard", "Glass guardrail", 0.4, e.L - 0.4, top + 0.12, top + 1.2, -0.7, -0.66)
            posts = max(2, round(e.L / 2.4))
            for k in range(posts + 1):
                u = k * (e.L - 0.8) / posts + 0.4
                e.box(parts, name + " roof guard posts", "Steel rail", u - 0.025, u + 0.025, top, top + 1.25, -0.72, -0.64)
    cx = sum(p[0] for p in ring) / len(ring)
    cz = sum(p[1] for p in ring) / len(ring)
    parts.box(name + " roof plant", "Equipment housing", cx + 6, cx + 13, deck, deck + 1.8, cz - 4, cz + 3)
    # Steel exterior stairs on the south face (photo-fitted: Carlos-Malamud-Plaza-2000.jpg right edge).
    south = [e for e in es if e.f[1] > 0.8 and e.L > 8]
    if south:
        e = max(south, key=lambda x: x.L)
        rise = (top - fb) / 2 / 14
        for k in range(2):
            start = e.p(e.L * 0.12 + k * 0.0, fb + k * (top - fb) / 2, 0.45 + 0.0)
            direction = e.t if k == 0 else (-e.t[0], -e.t[1])
            if k == 1:
                start = e.p(e.L * 0.12 + 14 * 0.28, fb + (top - fb) / 2, 0.45)
            stair_flight(parts, name + " south stairs", "Galvanized steel", "Stair tread", "Steel rail", start, direction, 1.5, rise, 0.28, 14)


def build_slate(parts, v):
    ring = v["ring"]
    fb, levels, fh = floors_of(v)
    top = v["top"]
    name = v["id"]
    es = edges(ring)
    flat(parts, name + " roof", "Roof dark membrane", ring, top - 0.4, True)
    for e in es:
        if e.L < 0.5:
            continue
        e.quad(parts, name + " plinth", "Dark concrete plinth", 0, e.L, v["bottom"], fb + 0.3, 0)
        e.box(parts, name + " slate base", "Slate panel", 0, e.L, fb + 0.3, top, -0.3, 0)
        # Vertical ribs every 0.6 m (photo-fitted: dark ribbed block behind the Strauss).
        for k in range(int(e.L / 0.6)):
            e.box(parts, name + " ribs", "Slate rib", k * 0.6 + 0.22, k * 0.6 + 0.38, fb + 0.3, top - 0.1, 0.0, 0.07)
        e.box(parts, name + " coping", "Parapet cap", -0.03, e.L + 0.03, top, top + 0.07, -0.28, 0.05)


def build_parking(parts, v):
    ring = v["ring"]
    fb, levels, fh = floors_of(v)
    top = v["top"]
    name = v["id"]
    es = edges(ring)
    for k in range(1, len(levels)):
        flat(parts, name + " decks", "Garage concrete", ring, levels[k] - 0.05, True)
    flat(parts, name + " roof", "Garage concrete", ring, top - 0.3, True)
    for e in es:
        if e.L < 0.5:
            continue
        e.quad(parts, name + " plinth", "Dark concrete plinth", 0, e.L, v["bottom"], fb + 0.4, 0)
        e.box(parts, name + " ground wall", "Garage concrete", 0, e.L, fb + 0.4, fb + 1.2, -0.4, 0)
        cols = max(2, round(e.L / 7.4))
        step = e.L / cols
        for lvl in range(len(levels) - 1):
            lo, hi = levels[lvl], levels[lvl + 1]
            # Spandrel beam and parapet wall of each deck.
            e.box(parts, name + " deck edges", "Garage concrete", 0, e.L, hi - 0.62, hi, -0.5, 0.0)
            e.box(parts, name + " deck parapets", "Garage concrete", 0, e.L, lo + 0.05, lo + 1.05, -0.3, 0.0)
            # Tan louvre screens in front of the open bays (photo-fitted).
            slats = 5
            for s in range(slats):
                y = lo + 1.2 + s * (hi - lo - 1.9) / slats
                for c in range(cols):
                    mat = "Garage louvre" if (c + lvl) % 2 else "Garage louvre dark"
                    e.box(parts, name + " louvres", mat, c * step + 0.3, (c + 1) * step - 0.3, y, y + 0.11, 0.05, 0.3)
            for c in range(cols + 1):
                u = c * step
                e.box(parts, name + " columns", "Garage concrete", max(0, u - 0.28), min(e.L, u + 0.28), lo, hi, -0.62, 0.0)
        e.box(parts, name + " roof parapet", "Garage concrete", 0, e.L, top - 0.3, top, -0.3, 0)
        e.box(parts, name + " roof cap", "Parapet cap", -0.02, e.L + 0.02, top, top + 0.06, -0.34, 0.04)
        for u, door in door_for_edge(v, e):
            # Open steel stair tower with landings at every level (photo-fitted: P2 / P4 labels).
            tower_w = 5.5
            e.box(parts, name + " stair tower", "Garage dark opening", u - tower_w / 2, u + tower_w / 2, fb + 0.4, top - 0.3, -3.6, -0.55)
            for k in range(len(levels) - 1):
                lo = levels[k]
                rise = (levels[k + 1] - lo) / 2 / 9
                for half in range(2):
                    start = e.p(u - tower_w / 2 + 0.9 + (0 if half == 0 else 9 * 0.28), lo + half * (levels[k + 1] - lo) / 2, -2.2 + half * -0.8)
                    direction = e.t if half == 0 else (-e.t[0], -e.t[1])
                    stair_flight(parts, name + " stairs", "Galvanized steel", "Stair tread", "Steel rail", start, direction, 1.4, rise, 0.28, 9)
                e.box(parts, name + " landings", "Galvanized steel", u - tower_w / 2 + 0.2, u + tower_w / 2 - 0.2, lo - 0.05, lo + 0.04, -3.5, -0.6)
            e.box(parts, name + " tower frame", "Cream concrete column", u - tower_w / 2 - 0.4, u - tower_w / 2, fb, top, -0.7, 0.0)
            e.box(parts, name + " tower frame", "Cream concrete column", u + tower_w / 2, u + tower_w / 2 + 0.4, fb, top, -0.7, 0.0)
            parts.lettering(name + " level label", "P1", e.p(u - tower_w / 2 - 0.6, fb + 1.5, 0.03), e.f, 0.9, 0.5, "Teal lettering")
    # Roof light standards and the stair-core penthouse.
    cx = sum(p[0] for p in ring) / len(ring)
    cz = sum(p[1] for p in ring) / len(ring)
    for k in range(6):
        x, z = cx - 12 + (k % 3) * 12, cz - 8 + (k // 3) * 16
        if inside(ring, (x, z)):
            parts.beam(name + " roof lights", "Steel rail", (x, top, z), (x, top + 1.4, z), 0.1)
            parts.box(name + " roof lights", "Equipment housing", x - 0.35, x + 0.35, top + 1.35, top + 1.45, z - 0.15, z + 0.15)
    for door in v["doors"][:1]:
        px, pz = door["x"] - door["nx"] * 7.0, door["z"] - door["nz"] * 7.0
        if all(inside(ring, (px + dx, pz + dz)) for dx in (-3.2, 3.2) for dz in (-3.2, 3.2)):
            parts.box(name + " penthouse", "Garage concrete", px - 3, px + 3, top - 0.3, top + 1.4, pz - 3, pz + 3)


def build_canopy(parts, v):
    ring = v["rawRing"]
    name = v["id"]
    y0 = v["floorBase"]
    top = v["top"]
    nw, ne = ring[1], ring[0]
    sw, se = ring[2], ring[3]
    # West line v1->v2 (plaza side), east line v0->v3 (Hall side).
    def west(t):
        return (nw[0] + (sw[0] - nw[0]) * t, nw[1] + (sw[1] - nw[1]) * t)
    def east(t):
        return (ne[0] + (se[0] - ne[0]) * t, ne[1] + (se[1] - ne[1]) * t)
    stations = 10
    ts = [0.02 + 0.96 * k / stations for k in range(stations + 1)]
    for t in ts:
        w, e = west(t), east(t)
        # Transverse primary beam (west -> east).
        parts.beam(name + " primary beams", "Pergola cream steel", (w[0], y0 + 0.25, w[1]), (e[0], y0 + 0.25, e[1]), 0.34, 0.62)
        # Knee braces at the plaza row.
        parts.beam(name + " knee braces", "Pergola cream steel", (w[0], y0 - 0.7, w[1]), (w[0] + (e[0] - w[0]) * 0.07, y0 + 0.2, w[1] + (e[1] - w[1]) * 0.07), 0.18)
    # Longitudinal purlins and photovoltaic panels.
    rows = 14
    for r in range(rows + 1):
        s = r / rows
        a = [(west(t)[0] * (1 - s) + east(t)[0] * s, west(t)[1] * (1 - s) + east(t)[1] * s) for t in (ts[0], ts[-1])]
        parts.beam(name + " purlins", "Pergola cream steel", (a[0][0], y0 + 0.62, a[0][1]), (a[1][0], y0 + 0.62, a[1][1]), 0.1, 0.16)
    for k in range(len(ts) - 1):
        for r in range(rows):
            if r % 4 == 3:
                continue
            s0, s1 = r / rows + 0.006, (r + 1) / rows - 0.006
            def pnt(t, s, y):
                wx, wz = west(t)
                ex, ez = east(t)
                return (wx * (1 - s) + ex * s, y, wz * (1 - s) + ez * s)
            t0, t1 = ts[k] + 0.004, ts[k + 1] - 0.004
            parts.quad(name + " PV panels", "Solar panel", pnt(t0, s0, y0 + 0.74), pnt(t1, s0, y0 + 0.74), pnt(t1, s1, y0 + 0.8), pnt(t0, s1, y0 + 0.8))


# --------------------------------------------------------------------------------------------------------------------

def build_site(parts, item):
    volumes = item["volumes"]
    for v in volumes:
        kind = v.get("tritonKind")
        if kind == "a_base":
            build_a_base(parts, v)
        elif kind == "a_upper":
            build_a_upper(parts, v)
        elif kind == "column":
            build_a_columns(parts, v)
        elif kind == "b_frame":
            build_b(parts, v)
        elif kind == "c_cylinder":
            build_c(parts, v)
        elif kind == "d_strauss":
            build_strauss(parts, v)
        elif kind == "d_hall":
            build_hall(parts, v)
        elif kind == "d_slate":
            build_slate(parts, v)
        elif kind == "p_deck":
            build_parking(parts, v)
        elif kind == "canopy":
            build_canopy(parts, v)
        else:
            raise ValueError("Unknown Triton volume kind " + str(kind))


def main():
    input_file, target = map(Path, sys.argv[sys.argv.index("--") + 1:])
    sites = json.loads(input_file.read_text())
    for item in sites:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        parts = Parts(material_library())
        build_site(parts, item)
        parts.finish()
        out = target / item["site"]["id"]
        out.mkdir(parents=True, exist_ok=True)
        bpy.ops.export_scene.gltf(filepath=str(out / "authored.glb"), export_format="GLB", export_yup=True,
                                  export_lights=False, export_cameras=False)


if __name__ == "__main__":
    main()
