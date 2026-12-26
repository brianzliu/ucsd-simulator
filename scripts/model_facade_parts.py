"""Reusable facade profiles for the surveyed building spec exporter."""


def facade_parts(panel, beam, face, point, system, length, low, top, floors, edge,
                 pitch=None, door=None, start=0, extension=False):
    """Lay out bays, recesses and floor bands over an edge or exposed lower run."""
    if top - low < .05 or length <= .01:
        return

    def skin(left, right, y0, y1, material, offset=0):
        if door and left < door["right"] and right > door["left"] and y0 < door["head"] and y1 > door["low"]:
            # Subtract the door opening from the tile. The glazing occupies its own recess.
            panel(left, min(right, door["left"]), y0, y1, material, offset)
            panel(max(left, door["right"]), right, y0, y1, material, offset)
            panel(max(left, door["left"]), min(right, door["right"]), y0, min(y1, door["low"]), material, offset)
            panel(max(left, door["left"]), min(right, door["right"]), max(y0, door["head"]), y1, material, offset)
        else:
            panel(left, right, y0, y1, material, offset)

    end = start + length
    if system == "solid" or length < .65:
        skin(start, end, low, top, 1)
        return
    bays = max(1, round(length / (pitch or (2.05 if system == "residential" else 2.65))))
    bay_width = length / bays
    floor = (top - low) / floors
    for row in range(floors):
        base = low + floor * row
        ceiling = base + floor
        storefront = system == "storefront" or row == 0 and (extension or system == "podium" and length > 5)
        curtain = system == "curtain"
        end_cap = system == "residential" and length < 33 and not extension
        for bay in range(bays):
            left = start + bay * bay_width
            right = left + bay_width
            pattern = (bay * 7 + edge * 11 + row * 3) % 13
            # Warm panels group around glazing instead of painting the entire facade one color.
            wall = 3 if storefront or end_cap and 0 < bay < bays - 1 else 4 if bay % 7 in (2, 3) else 1
            if storefront or curtain:
                width, sill_height, head_gap = .86, .06, .16 if storefront else .11
            else:
                width = .55 if end_cap else .34 + pattern % 3 * .05
                sill_height, head_gap = .29, .24
            sill = base + floor * sill_height
            head = ceiling - floor * head_gap
            window_width = bay_width * width
            margin = (bay_width - window_width) * (.5 if storefront or curtain else .36 if pattern % 2 else .63)
            w0, w1 = left + margin, left + margin + window_width
            recess = -.16
            for a, b, y0, y1 in [(left, right, base, sill), (left, right, head, ceiling),
                                 (left, w0, sill, head), (w1, right, sill, head)]:
                skin(a, b, y0, y1, wall)
            skin(w0, w1, sill, head, 5, recess)
            for u, flip in [(w0, False), (w1, True)]:
                if not door or not (door["left"] < u < door["right"] and sill < door["head"] and head > door["low"]):
                    reveal = [point(u, sill), point(u, sill, recess), point(u, head, recess), point(u, head)]
                    face(reveal[::-1] if flip else reveal, 4)
            for y in (sill, head):
                skin(w0, w1, y - .027, y + .027, 6, .025)
            for u in (w0, w1):
                skin(u - .019, u + .019, sill, head, 6, .025)
            if storefront or curtain:
                mid = (w0 + w1) / 2
                skin(mid - .023, mid + .023, sill, head, 6, -.13)
            if system == "residential" and (end_cap or bay % 14 == 7) and row > 0 and not extension:
                out = .36 if end_cap else .56
                beam(point(left, base + .12, out), point(right, base + .12, out), .12, 1)
                beam(point(left, base + 1.04, out), point(right, base + 1.04, out), .04, 6)
                beam(point((left + right) / 2, base + .12, out), point((left + right) / 2, base + 1.04, out), .035, 6)
        if length > 2:
            if door and door["low"] < ceiling - .08 < door["head"]:
                bands = [(start, door["left"]), (door["right"], end)]
            else:
                bands = [(start, end)]
            for left, right in bands:
                if right - left > .1:
                    beam(point(left, ceiling - .08, .08), point(right, ceiling - .08, .08), .15, 1)


def draw_part_primitives(face, beam, cylinder, item):
    """Draw shared facade parts (slab edges, fins, arcades, canopies, guard rails).

    The spec compiler resolves each part to boxes, cylinders and beams in site-local metres.
    Boxes use the survey collider frame, so blocking parts match their colliders exactly.
    """
    import math

    mat = item["material"]
    if item["shape"] == "box":
        c, s = math.cos(item["rotY"]), math.sin(item["rotY"])
        hw, hh, hd = item["halfW"], item["halfH"], item["halfD"]

        def corner(sx, sy, sz):
            lx, lz = sx * hw, sz * hd
            return (item["cx"] + lx * c + lz * s, item["cy"] + sy * hh, item["cz"] - lx * s + lz * c)

        a, b, cc, d = corner(-1, -1, -1), corner(1, -1, -1), corner(1, -1, 1), corner(-1, -1, 1)
        e, f, g, h = corner(-1, 1, -1), corner(1, 1, -1), corner(1, 1, 1), corner(-1, 1, 1)
        for loop in [(a, e, f, b), (b, f, g, cc), (cc, g, h, d), (d, h, e, a), (e, h, g, f), (a, b, cc, d)]:
            face(loop, mat)
    elif item["shape"] == "cylinder":
        cylinder(item["x"], item["z"], item["y0"], item["y1"], item["radius"], mat, 16)
    elif item["shape"] == "beam":
        beam(tuple(item["a"]), tuple(item["b"]), item["width"], mat)
