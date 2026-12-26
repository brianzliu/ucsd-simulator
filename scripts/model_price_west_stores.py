"""Price Center West storefronts for the survey mesh pipeline.

Each store occupies one surveyed facade edge. Layouts are written in `s`, the
distance in meters from the viewer's left end of the edge when looking at the
facade from outside (the ring is wound so the outward normal is (dz, -dx)).
Fitted to the references in map-agents/areas/price_center_west_stores/README.md.
"""

import math
from pathlib import Path

import bpy

# Material slots appended to build_shell() in export_survey_mesh.py.
RED, WHITE, CHARCOAL, FRAME_BLACK, FRAME_WHITE, SHOP_GLASS, NAVY, GOLD, SB_GREEN, \
    IN_FLOOR, IN_WALL, IN_CEILING, IN_WOOD, CREAM = range(11, 25)
CONCRETE, WINDOWS, FRAMES = 0, 2, 3

STORE_MATERIALS = (
    # name, linear RGB, roughness, metallic
    ("Target red panels", (0.604, 0.0, 0.0), 0.46, 0.30),
    ("Store white lettering", (0.80, 0.80, 0.78), 0.38, 0.0),
    ("Store charcoal panels", (0.030, 0.030, 0.034), 0.55, 0.30),
    ("Storefront black frames", (0.018, 0.018, 0.020), 0.42, 0.62),
    ("Storefront white frames", (0.78, 0.78, 0.76), 0.40, 0.55),
    ("Storefront glass", (0.11, 0.19, 0.22), 0.07, 0.52),
    ("Trove navy awning", (0.006, 0.022, 0.170), 0.90, 0.0),
    ("UCSD gold lettering", (1.0, 0.61, 0.0), 0.45, 0.10),
    ("Starbucks green", (0.0, 0.162, 0.069), 0.52, 0.05),
    ("Store interior floor", (0.36, 0.35, 0.33), 0.55, 0.0),
    ("Store interior wall", (0.70, 0.68, 0.63), 0.80, 0.0),
    ("Store interior ceiling", (0.10, 0.10, 0.10), 0.90, 0.0),
    ("Store interior wood", (0.12, 0.065, 0.035), 0.60, 0.0),
    ("Bookstore cream lettering", (0.70, 0.66, 0.55), 0.55, 0.0),
)

FONTS = {
    "helvetica": "/System/Library/Fonts/Helvetica.ttc",
    "avenir": "/System/Library/Fonts/Avenir Next.ttc",
}


def _newell(points):
    nx = ny = nz = 0.0
    for i, (x1, y1, z1) in enumerate(points):
        x2, y2, z2 = points[(i + 1) % len(points)]
        nx += (y1 - y2) * (z1 + z2)
        ny += (z1 - z2) * (x1 + x2)
        nz += (x1 - x2) * (y1 + y2)
    return nx, ny, nz


def _mesh_from_text(body, font, resolution=3):
    curve = bpy.data.curves.new("store_text", "FONT")
    curve.body = body
    curve.size = 1.0
    curve.extrude = 0.5
    curve.resolution_u = resolution
    curve.offset = 0.0
    path = FONTS.get(font)
    if path and Path(path).exists():
        curve.font = bpy.data.fonts.load(path)
    obj = bpy.data.objects.new("store_text", curve)
    bpy.context.scene.collection.objects.link(obj)
    try:
        mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    finally:
        bpy.data.objects.remove(obj)
        bpy.data.curves.remove(curve)
    return mesh


class StoreFacade:
    """Draws store parts on one surveyed edge through the shared face() emitter."""

    def __init__(self, face, edge, roof, foundation):
        self.emit = face
        x, z, nx, nz = edge
        self.x, self.z = x, z
        self.length = math.hypot(nx - x, nz - z)
        self.dx, self.dz = (nx - x) / self.length, (nz - z) / self.length
        self.out = (self.dz, 0.0, -self.dx)
        self.sdir = (-self.dx, 0.0, -self.dz)
        self.roof, self.foundation = roof, foundation

    # -- coordinate helpers -------------------------------------------------
    def point(self, u, y, o=0.0):
        return (self.x + self.dx * u + self.dz * o, y, self.z + self.dz * u - self.dx * o)

    def P(self, s, y, o=0.0):
        return self.point(self.length - s, y, o)

    def poly(self, points, mat, hint):
        nx, ny, nz = _newell(points)
        if nx * hint[0] + ny * hint[1] + nz * hint[2] < 0:
            points = points[::-1]
        self.emit(points, mat)

    # -- primitives ---------------------------------------------------------
    def quad(self, s0, s1, y0, y1, mat, o=0.0, inward=False):
        if s1 <= s0 or y1 <= y0:
            return
        hint = tuple(-c for c in self.out) if inward else self.out
        self.poly([self.P(s0, y0, o), self.P(s0, y1, o), self.P(s1, y1, o), self.P(s1, y0, o)], mat, hint)

    def box(self, s0, s1, y0, y1, o0, o1, mat, back=True):
        if s1 <= s0 or y1 <= y0 or o1 <= o0:
            return
        corners = {(i, j, k): self.P((s0, s1)[i], (y0, y1)[j], (o0, o1)[k])
                   for i in (0, 1) for j in (0, 1) for k in (0, 1)}
        centre = tuple(sum(c[a] for c in corners.values()) / 8 for a in range(3))
        faces = [((0, 0, 0), (0, 1, 0), (0, 1, 1), (0, 0, 1)), ((1, 0, 0), (1, 0, 1), (1, 1, 1), (1, 1, 0)),
                 ((0, 0, 0), (0, 0, 1), (1, 0, 1), (1, 0, 0)), ((0, 1, 0), (1, 1, 0), (1, 1, 1), (0, 1, 1)),
                 ((0, 0, 1), (0, 1, 1), (1, 1, 1), (1, 0, 1))]
        if back:
            faces.append(((0, 0, 0), (1, 0, 0), (1, 1, 0), (0, 1, 0)))
        for corner_ids in faces:
            pts = [corners[c] for c in corner_ids]
            mid = tuple(sum(p[a] for p in pts) / 4 for a in range(3))
            self.poly(pts, mat, tuple(mid[a] - centre[a] for a in range(3)))

    def prism(self, profile, s0, s1, mat):
        """Extrude a polygon given in (outward offset, y) between two s positions."""
        n = len(profile)
        cx = sum(p[0] for p in profile) / n
        cy = sum(p[1] for p in profile) / n
        for i in range(n):
            (oa, ya), (ob, yb) = profile[i], profile[(i + 1) % n]
            pts = [self.P(s0, ya, oa), self.P(s0, yb, ob), self.P(s1, yb, ob), self.P(s1, ya, oa)]
            mid_o, mid_y = (oa + ob) / 2, (ya + yb) / 2
            mid = self.P((s0 + s1) / 2, mid_y, mid_o)
            centre = self.P((s0 + s1) / 2, cy, cx)
            self.poly(pts, mat, tuple(mid[a] - centre[a] for a in range(3)))
        for s, sign in ((s0, -1), (s1, 1)):
            self.poly([self.P(s, y, o) for o, y in profile], mat,
                      tuple(sign * c for c in self.sdir))

    def ring(self, centre, e1, e2, normal, r0, r1, thick, mat, segments=36):
        """Flat annulus or disc (r0 = 0) with a short rim, facing `normal`."""
        def at(radius, a, lift):
            return tuple(centre[k] + e1[k] * math.cos(a) * radius + e2[k] * math.sin(a) * radius
                         + normal[k] * lift for k in range(3))
        for i in range(segments):
            a, b = 2 * math.pi * i / segments, 2 * math.pi * (i + 1) / segments
            if r0 > 0:
                self.poly([at(r0, a, thick), at(r1, a, thick), at(r1, b, thick), at(r0, b, thick)], mat, normal)
                inner_mid = at(r0, (a + b) / 2, thick / 2)
                self.poly([at(r0, a, 0), at(r0, a, thick), at(r0, b, thick), at(r0, b, 0)], mat,
                          tuple(centre[k] - inner_mid[k] + normal[k] * thick / 2 for k in range(3)))
            else:
                self.poly([at(0, a, thick), at(r1, a, thick), at(r1, b, thick)], mat, normal)
            outer_mid = at(r1, (a + b) / 2, thick / 2)
            self.poly([at(r1, a, 0), at(r1, b, 0), at(r1, b, thick), at(r1, a, thick)], mat,
                      tuple(outer_mid[k] - centre[k] - normal[k] * thick / 2 for k in range(3)))

    def text(self, body, font, s_left, y_bottom, o, width, depth, mat, bold=0.0, align="left"):
        """Lettering whose baseline-bottom sits at y_bottom, scaled to `width` meters."""
        mesh = _mesh_from_text(body, font)
        xs = [v.co.x for v in mesh.vertices]
        ys = [v.co.y for v in mesh.vertices]
        zs = [v.co.z for v in mesh.vertices]
        scale = width / (max(xs) - min(xs))
        depth_scale = depth / (max(zs) - min(zs))
        start = s_left - width / 2 if align == "center" else s_left

        def mapped(co):
            return self.P(start + (co.x - min(xs)) * scale, y_bottom + (co.y - min(ys)) * scale,
                          o + (co.z - min(zs)) * depth_scale)
        up = (0.0, 1.0, 0.0)
        for polygon in mesh.polygons:
            n = polygon.normal
            hint = tuple(self.sdir[k] * n.x + up[k] * n.y + self.out[k] * n.z for k in range(3))
            self.poly([mapped(mesh.vertices[v].co) for v in polygon.vertices], mat, hint)
        height = (max(ys) - min(ys)) * scale
        bpy.data.meshes.remove(mesh)
        return height

    # -- wall and window helpers --------------------------------------------
    def wall(self, ground, top, openings):
        """Solid stone between ground and top, leaving glazed/recessed openings clear."""
        self.quad(0, self.length, self.foundation, ground, CONCRETE)
        cuts = sorted({0.0, self.length, *[v for o in openings for v in (o[0], o[1])]})
        for a, b in zip(cuts, cuts[1:]):
            inside = [o for o in openings if o[0] <= a + 1e-6 and o[1] >= b - 1e-6]
            if not inside:
                self.quad(a, b, ground, top, CONCRETE)
            else:
                o = inside[0]
                self.quad(a, b, ground, o[2], CONCRETE)
                self.quad(a, b, o[3], top, CONCRETE)

    def upper(self, ground, floors, floor_height):
        """Windows on the floors above the storefront level."""
        self._upper_windows(ground, floors, floor_height)

    def _upper_windows(self, ground, floors, floor_height):
        length = self.length
        margin = min(0.54, length / 6)
        span = length - 2 * margin
        bays = max(1, round(span / 1.6))
        base = ground + floor_height
        self.quad(0, margin, base, self.roof, CONCRETE)
        self.quad(length - margin, length, base, self.roof, CONCRETE)
        for floor in range(1, floors):
            floor_y = ground + floor * floor_height
            sill, lintel = floor_y + floor_height * 0.25, floor_y + floor_height * 0.83
            self.quad(margin, length - margin, floor_y, sill, CONCRETE)
            self.quad(margin, length - margin, lintel, floor_y + floor_height, CONCRETE)
            for bay in range(bays):
                left = margin + span * bay / bays
                right = margin + span * (bay + 1) / bays
                jamb = min(0.16, (right - left) * 0.14)
                lo, hi = left + jamb, right - jamb
                depth = -0.20
                self.quad(left, lo, sill, lintel, FRAMES)
                self.quad(hi, right, sill, lintel, FRAMES)
                self.quad(lo, hi, sill, lintel, WINDOWS, depth)
                for s_edge, sign in ((lo, 1), (hi, -1)):
                    self.poly([self.P(s_edge, sill, 0), self.P(s_edge, sill, depth),
                               self.P(s_edge, lintel, depth), self.P(s_edge, lintel, 0)],
                              CONCRETE, tuple(sign * c for c in self.sdir))
                self.poly([self.P(lo, sill, 0), self.P(hi, sill, 0), self.P(hi, sill, depth), self.P(lo, sill, depth)],
                          CONCRETE, (0, 1, 0))
                self.poly([self.P(lo, lintel, 0), self.P(hi, lintel, 0), self.P(hi, lintel, depth), self.P(lo, lintel, depth)],
                          CONCRETE, (0, -1, 0))

    def recess(self, s0, s1, y0, y1, depth, side_mat=CONCRETE):
        """Reveal returns, soffit and sill for an opening pushed `depth` into the wall."""
        self.poly([self.P(s0, y0, 0), self.P(s0, y1, 0), self.P(s0, y1, -depth), self.P(s0, y0, -depth)],
                  side_mat, self.sdir)
        self.poly([self.P(s1, y0, 0), self.P(s1, y0, -depth), self.P(s1, y1, -depth), self.P(s1, y1, 0)],
                  side_mat, tuple(-c for c in self.sdir))
        self.poly([self.P(s0, y1, 0), self.P(s1, y1, 0), self.P(s1, y1, -depth), self.P(s0, y1, -depth)],
                  side_mat, (0, -1, 0))
        self.poly([self.P(s0, y0, 0), self.P(s0, y0, -depth), self.P(s1, y0, -depth), self.P(s1, y0, 0)],
                  CONCRETE, (0, 1, 0))

    def room(self, s0, s1, y0, y1, front, depth, wall=IN_WALL, floor=IN_FLOOR, ceiling=IN_CEILING):
        """Lit shell behind the glass so interiors read through the translucent panes."""
        back = front - depth
        self.quad(s0, s1, y0, y1, wall, back)
        self.poly([self.P(s0, y0, front), self.P(s0, y1, front), self.P(s0, y1, back), self.P(s0, y0, back)],
                  wall, self.sdir)
        self.poly([self.P(s1, y0, front), self.P(s1, y0, back), self.P(s1, y1, back), self.P(s1, y1, front)],
                  wall, tuple(-c for c in self.sdir))
        self.poly([self.P(s0, y0, front), self.P(s0, y0, back), self.P(s1, y0, back), self.P(s1, y0, front)],
                  floor, (0, 1, 0))
        self.poly([self.P(s0, y1, front), self.P(s1, y1, front), self.P(s1, y1, back), self.P(s0, y1, back)],
                  ceiling, (0, -1, 0))

    def storefront_glass(self, s0, s1, y0, y1, o, mullions, rails, frame_mat, frame=0.055, door=None):
        """Glass wall with frames; `door` = (s_left, s_right, head_y) draws door stiles and bars."""
        self.quad(s0, s1, y0, y1, SHOP_GLASS, o)
        for s in mullions:
            self.box(s - frame / 2, s + frame / 2, y0, y1, o, o + 0.07, frame_mat, back=False)
        for y in rails:
            self.box(s0, s1, y - frame / 2, y + frame / 2, o, o + 0.07, frame_mat, back=False)
        self.box(s0, s1, y1 - frame, y1, o, o + 0.08, frame_mat, back=False)
        self.box(s0, s1, y0, y0 + 0.22, o, o + 0.08, frame_mat, back=False)
        if door:
            dl, dr, _ = door
            for s in (dl, dr):
                self.box(s - 0.045, s + 0.045, y0, y1, o, o + 0.09, frame_mat, back=False)
            leaves = max(1, round((dr - dl) / 1.0))
            for k in range(leaves):
                mid = dl + (dr - dl) * (k + 0.5) / leaves
                for side in (-0.12, 0.12):
                    self.box(mid + side - 0.016, mid + side + 0.016, y0 + 0.85, y0 + 1.30, o + 0.07, o + 0.12,
                             frame_mat, back=False)

    # -- stores -------------------------------------------------------------
    def target(self, ground, floors, floor_height, door_s):
        L = self.length
        g, top = ground, ground + floor_height
        door = (door_s - 2.1, door_s + 2.1)
        head = g + 3.6
        depth = 0.9
        self.wall(g, top, [(door[0], door[1], g, head)])
        self.upper(g, floors, floor_height)
        # Vestibule: charcoal reveals, glazed back wall in black frames, three door leaves.
        self.recess(door[0], door[1], g, head, depth, CHARCOAL)
        glass_o = -depth
        self.storefront_glass(door[0], door[1], g, head, glass_o,
                              [door[0] + 1.4, door[0] + 2.8], [g + 2.45], FRAME_BLACK,
                              door=(door[0] + 1.4, door[0] + 2.8, g + 2.45))
        self.box(door[0] - 0.12, door[1] + 0.12, head, head + 0.12, 0.0, 0.10, FRAME_BLACK, back=False)
        self.box(door[0] - 0.12, door[0], g, head, 0.0, 0.10, FRAME_BLACK, back=False)
        self.box(door[1], door[1] + 0.12, g, head, 0.0, 0.10, FRAME_BLACK, back=False)
        # Interior: pale sales floor, red shelving run, red checkout lanes with self-checkout pylons.
        self.room(door[0], door[1], g, head, glass_o - 0.05, 3.2)
        self.quad(door[0], door[1], g + 1.0, g + 1.5, RED, glass_o - 3.25)
        for s0 in (door[0] + 0.25, door[1] - 1.45):
            self.box(s0, s0 + 1.2, g, g + 1.5, glass_o - 2.6, glass_o - 2.0, RED)
        for k in range(3):
            c = door[0] + 0.7 + k * 1.4
            self.box(c - 0.35, c + 0.35, g, g + 0.95, glass_o - 1.45, glass_o - 0.95, RED)
            self.box(c - 0.12, c + 0.12, g + 0.95, g + 2.1, glass_o - 1.35, glass_o - 1.2, CHARCOAL)
            self.box(c - 0.3, c + 0.3, g + 2.1, g + 2.5, glass_o - 1.4, glass_o - 1.15, WHITE)
        # Red metal panel wall to the viewer's right of the door, a dark end block at the corner,
        # and the sign (2020 reference photo).
        red0 = door[1] + 0.2
        red1 = min(red0 + 7.4, L - 2.1)
        dark0, dark1 = red1 + 0.1, L - 0.05
        bottom = g - 0.5
        panels = max(1, round((red1 - red0) / 1.2))
        for k in range(panels):
            a = red0 + (red1 - red0) * k / panels + 0.012
            b = red0 + (red1 - red0) * (k + 1) / panels - 0.012
            self.box(a, b, bottom, g + 3.65, 0.0, 0.08, RED, back=False)
        self.box(red0, red1, g + 3.65, g + 3.72, 0.0, 0.1, CHARCOAL, back=False)
        self.box(dark0, dark1, bottom, g + 3.72, 0.0, 0.34, CHARCOAL, back=False)
        # Bullseye (white ring, red gap, white dot) and white lowercase wordmark.
        cy = g + 2.35
        cs = red0 + 0.45 + 0.78
        centre = self.P(cs, cy, 0.08)
        e1 = self.sdir
        e2 = (0.0, 1.0, 0.0)
        for r0, r1 in ((0.61, 0.78), (0.0, 0.31)):
            self.ring(centre, e1, e2, self.out, r0, r1, 0.045, WHITE)
        self.text("target", "helvetica", cs + 0.78 + 0.25, cy - 0.52, 0.08, 3.5, 0.05, WHITE)
        # Red blade sign on the side wall past the corner, facing Library Walk and the street.
        self.box(L - 0.1, L + 1.05, g + 2.7, g + 3.85, -1.27, -1.13, RED)
        for side in (-1, 1):
            centre = self.P(L + 0.5, g + 3.28, -1.2)
            normal = tuple(side * c for c in self.out)
            for r0, r1 in ((0.27, 0.37), (0.0, 0.14)):
                self.ring(tuple(centre[k] + normal[k] * 0.07 for k in range(3)), self.sdir, (0.0, 1.0, 0.0),
                          normal, r0, r1, 0.025, WHITE, 24)

    def trove(self, ground, floors, floor_height, door_s):
        L = self.length
        g, top = ground, ground + floor_height
        half = 2.5
        a, b = door_s - half, door_s + half
        head = g + 2.75
        depth = 0.22
        self.wall(g, top, [(a, b, g, head)])
        self.upper(g, floors, floor_height)
        self.recess(a, b, g, head, depth, CONCRETE)
        o = -depth
        # Navy vinyl side panels, paired glass doors, white aluminium frames.
        for s0, s1 in ((a + 0.06, door_s - 1.0), (door_s + 1.0, b - 0.06)):
            self.quad(s0, s1, g + 0.12, head - 0.06, NAVY, o + 0.02)
            self.box(s0, s1, g + 0.12, g + 0.22, o, o + 0.07, FRAME_WHITE, back=False)
        self.storefront_glass(door_s - 1.0, door_s + 1.0, g, head, o, [door_s], [g + 2.30], FRAME_WHITE,
                              door=(door_s - 1.0, door_s + 1.0, g + 2.3))
        for s in (door_s - 1.0, door_s + 1.0, a + 0.03, b - 0.03):
            self.box(s - 0.04, s + 0.04, g, head, o, o + 0.09, FRAME_WHITE, back=False)
        self.box(a, b, head - 0.07, head, o, o + 0.09, FRAME_WHITE, back=False)
        # Interior: the Blue Kiosk to the left and the Gold Kiosk to the right of the entrance, then the counter.
        self.room(a, b, g, head, o - 0.05, 3.0)
        self.box(door_s - 1.9, door_s - 1.0, g, g + 1.65, o - 1.0, o - 0.45, NAVY)
        self.box(door_s + 1.0, door_s + 1.9, g, g + 1.65, o - 1.0, o - 0.45, GOLD)
        self.box(door_s - 1.5, door_s + 1.5, g, g + 1.05, o - 2.3, o - 1.7, NAVY)
        self.box(door_s - 1.55, door_s + 1.55, g + 1.05, g + 1.1, o - 2.35, o - 1.65, WHITE)
        # Navy shed awning with gold wordmark on the valance.
        aw0, aw1 = max(0.25, door_s - 2.9), min(L - 0.25, door_s + 2.9)
        self.prism([(0.0, g + 3.58), (1.25, g + 3.08), (1.25, g + 2.62), (0.0, g + 3.0)], aw0, aw1, NAVY)
        self.text("THE TROVE", "avenir", door_s, g + 2.70, 1.255, 2.55, 0.03, GOLD, align="center")

    def starbucks(self, ground, floors, floor_height, door_s, with_sign):
        L = self.length
        g, top = ground, ground + floor_height
        a, b = 0.6, L - 0.6
        head = g + 3.15
        depth = 0.3
        self.wall(g, top, [(a, b, g, head)])
        self.upper(g, floors, floor_height)
        self.recess(a, b, g, head, depth, CONCRETE)
        o = -depth
        bulk = g + 0.9
        self.quad(a, b, g, bulk, CHARCOAL, o)
        step = (b - a) / max(1, round((b - a) / 1.2))
        mullions = [a + step * k for k in range(1, round((b - a) / step))]
        self.storefront_glass(a, b, bulk, head, o, mullions, [bulk + 1.1], FRAME_BLACK)
        for s in (a, b):
            self.box(s - 0.05, s + 0.05, g, head, o, o + 0.09, FRAME_BLACK, back=False)
        # Interior: dark-wood floor and counter, green back wall with menu boards and warm pendants.
        self.room(a, b, g, head, o - 0.05, 3.6, wall=SB_GREEN, floor=IN_WOOD)
        if with_sign:
            self.box(a + 0.3, b - 0.3, g, g + 1.05, o - 2.5, o - 1.8, IN_WOOD)
            self.box(a + 0.25, b - 0.25, g + 1.05, g + 1.1, o - 2.55, o - 1.75, WHITE)
            for k in range(3):
                c = door_s + (k - 1) * 1.7
                self.quad(c - 0.65, c + 0.65, g + 1.6, g + 2.6, CHARCOAL, o - 3.62)
                for row in range(4):
                    self.quad(c - 0.5, c + 0.2 + 0.1 * (row % 2), g + 1.75 + row * 0.2, g + 1.83 + row * 0.2, WHITE, o - 3.6)
                self.box(c - 0.1, c + 0.1, g + 2.55, g + 3.0, o - 1.2, o - 1.0, GOLD)
        # Green fascia band; lettering and projecting roundel at the tip.
        f0, f1 = max(0.2, a - 0.15), min(L - 0.2, b + 0.15)
        self.box(f0, f1, head + 0.08, head + 0.98, 0.0, 0.16, SB_GREEN, back=False)
        if with_sign:
            self.text("STARBUCKS", "avenir", door_s, head + 0.30, 0.16, 3.1, 0.03, WHITE, align="center")

    def starbucks_door(self, ground, floors, floor_height):
        """Paired glass doors filling the narrow rounded corner at the north tip."""
        L = self.length
        g, top = ground, ground + floor_height
        a, b, head, depth = 0.12, L - 0.12, g + 2.75, 0.25
        self.wall(g, top, [(a, b, g, head)])
        self.quad(0, L, top, self.roof, CONCRETE)
        self.recess(a, b, g, head, depth, CONCRETE)
        middle = (a + b) / 2
        self.storefront_glass(a, b, g, head, -depth, [a + 0.03, middle, b - 0.03], [g + 2.3], FRAME_BLACK,
                              door=(a + 0.03, b - 0.03, g + 2.3))
        self.room(a, b, g, head, -depth - 0.05, 1.1, wall=SB_GREEN, floor=IN_WOOD)
        self.box(0.0, L, head + 0.08, head + 0.98, 0.0, 0.16, SB_GREEN, back=False)
        self.text("STARBUCKS", "avenir", middle, head + 0.43, 0.16, 1.5, 0.03, WHITE, align="center")


def build_store_edge(face, edge, roof, foundation, stores):
    """Draw every store assigned to one ring edge; returns nothing."""
    facade = StoreFacade(face, edge, roof, foundation)
    for store in stores:
        kind = store["kind"]
        ground = store["ground"]
        floors = max(2, round((roof - ground) / 4.3))
        floor_height = (roof - ground) / floors
        door_s = facade.length - store["u"]
        if kind == "target":
            facade.target(ground, floors, floor_height, door_s)
        elif kind == "trove":
            facade.trove(ground, floors, floor_height, door_s)
        elif kind == "starbucks":
            facade.starbucks_door(ground, floors, floor_height)
        elif kind in ("starbucks_sign", "starbucks_window"):
            facade.starbucks(ground, floors, floor_height, door_s, kind == "starbucks_sign")
        else:
            raise ValueError(f"Unknown store kind {kind}")


def build_store_sign(face, edge, roof, foundation, sign):
    """Cream 'bookstore' lettering on the plaza face of the south wing (2019 reference photo)."""
    facade = StoreFacade(face, edge, roof, foundation)
    centre = facade.length - max(0.0, min(facade.length, (
        (sign["x"] - edge[0]) * facade.dx + (sign["z"] - edge[1]) * facade.dz)))
    facade.text(sign["text"], "helvetica", centre, 4.4, 0.1, 4.8, 0.07, CREAM, align="center")
