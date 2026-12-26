"""Model Ridge Walk North from UC San Diego's surveyed roof and grade controls."""
import json
import math
from pathlib import Path

import bpy
from mathutils import Matrix, Vector


PALETTES = {
    # Colours fitted to the HMC Architects project photographs (see
    # map-agents/areas/marshall/refs/README.md): Alianza cream panels with
    # blue-grey spandrels, Umoja copper with tan, Coalition terracotta/rust
    # colour-blocking, silver-teal pinstripes on the east Umoja tower, slate
    # grey on the lower Alianza tower, orange-copper fins on Malk Hall.
    "aluminum": ("#e2d8c0", "#d8cdb2", "#ece3cd", "#cfc3a8", "#dcd0b6"),
    "sage": ("#b7c6c0", "#a9bdb8", "#c3cfc8", "#9fb5b6", "#bdc9c4"),
    "slate": ("#6d727a", "#5c616a", "#777c82", "#51565e", "#686d75"),
    "umber": ("#a2603f", "#b9764b", "#8b4f34", "#cf9a6c", "#9c5a3b"),
    "corten": ("#9a4f36", "#b66a46", "#7d4a38", "#c98f66", "#a85a3e"),
    "malk": ("#b5552f", "#c9703f", "#8e3f2b", "#d98a55", "#a04a2c"),
    # Wikimedia Commons "Marshall Apartments, UCSD" (CC BY 3.0): pale grey-white stucco.
    "stucco": ("#d6d5cb", "#d0cec3", "#dad8ce", "#cac9be", "#d3d1c6"),
    # Commons Peterson Hall / Cognitive Science Building photographs: warm cream stucco.
    "cream": ("#dfd6c0", "#d9cfb8", "#e3dac6", "#d2c8b0", "#dcd2bb"),
}


def material(name, color, rough=0.62, metal=0.12, emit=0.0):
    def linear(channel):
        return channel / 12.92 if channel < 0.04045 else ((channel + 0.055) / 1.055) ** 2.4

    rgba = (*[linear(int(color[i:i + 2], 16) / 255) for i in (1, 3, 5)], 1)
    result = bpy.data.materials.new(name)
    result.use_nodes = True
    result.diffuse_color = rgba
    node = result.node_tree.nodes.get("Principled BSDF")
    node.inputs["Base Color"].default_value = rgba
    node.inputs["Roughness"].default_value = rough
    node.inputs["Metallic"].default_value = metal
    if emit:
        node.inputs["Emission Color"].default_value = rgba
        node.inputs["Emission Strength"].default_value = emit
    return result


class MeshBatch:
    def __init__(self, name, materials):
        self.name = name
        self.materials = materials
        self.vertices = []
        self.faces = []
        self.indices = []

    def face(self, coords, mat):
        first = len(self.vertices)
        self.vertices.extend((x, -z, y) for x, y, z in coords)
        self.faces.append(tuple(range(first, len(self.vertices))))
        self.indices.append(self.materials.index(mat))

    def walls(self, bottom, top, mat):
        for i in range(len(bottom)):
            j = (i + 1) % len(bottom)
            self.face([bottom[i], top[i], top[j], bottom[j]], mat)

    def box(self, left, right, bottom, top, front, back, mat):
        low = [(left, bottom, front), (right, bottom, front), (right, bottom, back), (left, bottom, back)]
        high = [(x, top, z) for x, _, z in low]
        self.walls(low, high, mat)
        self.face(high[::-1], mat)
        self.face(low, mat)

    def finish(self):
        if not self.faces:
            return
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.vertices, [], self.faces)
        mesh.update()
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.collection.objects.link(obj)
        for mat in self.materials:
            mesh.materials.append(mat)
        uv = mesh.uv_layers.new(name="Facade metres")
        for poly, index in zip(mesh.polygons, self.indices):
            poly.material_index = index
            for i in poly.loop_indices:
                v = mesh.vertices[mesh.loops[i].vertex_index].co
                u = v.x if abs(poly.normal.y) >= abs(poly.normal.x) else v.y
                uv.data[i].uv = (u * 0.5, v.z * 0.5)


STYLE_PALETTE = {"apartment": "stucco", "institutional": "cream", "peterson": "cream", "cogsci": "cream",
                 "communication": "cream", "dining": "cream"}


def volume_palette(volume_id):
    if volume_id.startswith("7483A"):
        return "aluminum"
    if volume_id.startswith("7483B"):
        return "slate"
    if volume_id.startswith(("7484B", "7484A_1", "umoja_glazed_link")):
        return "sage"
    if volume_id.startswith("7484A"):
        return "umber"
    if volume_id.startswith(("7485", "coalition")):
        return "corten"
    return "malk"


def inside(x, z, ring, edge_clearance=0):
    contained = False
    for (ax, az), (bx, bz) in zip(ring, ring[1:] + ring[:1]):
        dx, dz = bx - ax, bz - az
        if (az > z) != (bz > z) and x < ax + dx * (z - az) / dz:
            contained = not contained
        length = dx * dx + dz * dz
        if edge_clearance and length > 0:
            t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / length))
            if math.hypot(x - ax - t * dx, z - az - t * dz) < edge_clearance:
                return False
    return contained


def clip(ring, axis, line, side):
    result = []
    for p, q in zip(ring, ring[1:] + ring[:1]):
        dp, dq = (p[axis] - line) * side, (q[axis] - line) * side
        if dp >= 0:
            result.append(p)
        if (dp < 0) != (dq < 0):
            mix = dp / (dp - dq)
            result.append(tuple(p[i] + (q[i] - p[i]) * mix for i in range(2)))
    return result


def roof_top(batch, ring, top, mats, courtyard, membrane="White roof membrane"):
    if courtyard:
        hx, hz, hw, hd = courtyard
        x0, x1, z0, z1 = hx - hw, hx + hw, hz - hd, hz + hd
        west = clip(ring, 0, x0, -1)
        east = clip(ring, 0, x1, 1)
        middle = clip(clip(ring, 0, x0, 1), 0, x1, -1)
        sheets = [west, east, clip(middle, 1, z0, -1), clip(middle, 1, z1, 1)]
        hole = [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
        for i, a in enumerate(hole):
            b = hole[(i + 1) % len(hole)]
            batch.face([(b[0], top - 0.8, b[1]), (b[0], top, b[1]), (a[0], top, a[1]), (a[0], top - 0.8, a[1])], mats["Dark plinth"])
        batch.face([(x, top - 0.8, z) for x, z in hole[::-1]], mats["Roof light well"])
    else:
        sheets = [ring]
    for sheet in sheets:
        if len(sheet) >= 3:
            batch.face([(x, top, z) for x, z in sheet[::-1]], mats[membrane])


def label(text, center, tangent, size, mat):
    curve = bpy.data.curves.new(text, "FONT")
    curve.body = text
    curve.size = size
    curve.align_x = "CENTER"
    curve.extrude = 0.007
    curve.materials.append(mat)
    obj = bpy.data.objects.new(text, curve)
    bpy.context.collection.objects.link(obj)
    x, y, z = center
    dx, dz = tangent
    obj.matrix_world = Matrix(((-dx, 0, dz, x), (dz, 0, dx, -z), (0, 1, 0, y), (0, 0, 0, 1)))
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    obj.select_set(False)


def build_marshall(data):
    site_id = data["datum"]["id"]
    survey_origin = ((data["datum"]["lon"] + 117.23765) * 93480, (32.88116 - data["datum"]["lat"]) * 110900)
    mats = {}
    for name, color, rough, metal, *rest in (
        ("Board-formed concrete", "#b4a287", 0.95, 0.0),
        ("Dark plinth", "#5b5b54", 0.92, 0.0),
        ("Black window cassette", "#3a4050", 0.48, 0.35),
        ("Rammed earth strata", "#9d8768", 0.95, 0.0),
        ("Glazed residential panes", "#41555b", 0.19, 0.34),
        ("Glazed residential panes – shadows", "#27363a", 0.24, 0.30),
        ("Glazed amenity entrance", "#6f9490", 0.23, 0.28, 0.12),
        ("Aluminum window frame", "#293537", 0.44, 0.46),
        ("Entry fixtures and signage", "#dadbd0", 0.44, 0.37),
        ("Roof parapet cap", "#d7dad8", 0.63, 0.24),
        ("White roof membrane", "#eef0ec", 0.91, 0.0),
        ("Sand roof membrane", "#d9c8a3", 0.9, 0.0),
        ("Roof walkway pads", "#b5b7af", 0.89, 0.02),
        ("Roof light well", "#4a5955", 0.77, 0.10),
        ("Service equipment", "#a6aead", 0.67, 0.18),
        ("Mechanical grilles", "#53615f", 0.66, 0.24),
        ("Courtyard canopy", "#4c5150", 0.80, 0.10),
        ("Weathered timber fascia", "#6f6a60", 0.88, 0.0),
        ("Glass block", "#a9b8b2", 0.2, 0.1),
        ("Corrugated metal canopy", "#9aa3a2", 0.55, 0.5),
        ("Round rammed-earth column", "#a8987c", 0.93, 0.0),
        ("Shopfront dark ribbed metal", "#343b41", 0.74, 0.1),
        ("Shopfront mint graphic", "#83c2a9", 0.7, 0.02),
        ("Shopfront cream graphic", "#dbe1b7", 0.7, 0.02),
        ("Shopfront berry graphic", "#9a4565", 0.7, 0.02),
    ):
        mats[name] = material(name, color, rough, metal, *(rest or [0.0]))
    site_palette = {key: [material(f"{key.title()} facade panel {i + 1}", color)
                          for i, color in enumerate(colors)] for key, colors in PALETTES.items()}
    parts = list(mats.values()) + [mat for colors in site_palette.values() for mat in colors]
    materials = mats
    torig = Path(__file__).resolve().parent.parent / "src/world/buildingMeshes/marshallRoofDetail.json"
    equipment_points = json.loads(torig.read_text())
    key = next((name for name in equipment_points if name.lower() in site_id), "")
    equipment = [(x - survey_origin[0], z - survey_origin[1]) for x, z in equipment_points.get(key, [])]
    for shape in data["volumes"]:
        palette = STYLE_PALETTE.get(shape.get("marshallStyle"), "aluminum") if shape.get("marshallStyle") else volume_palette(shape["id"])
        build_volume(shape, materials, site_palette[palette], parts, equipment, survey_origin)


def build_volume(shape, mats, panel_palette, parts, equipment, origin):
    ring = shape["ring"]
    tier = shape["id"]
    top, bottom, start, floors = (shape[k] for k in ("top", "bottom", "floorBase", "floors"))
    curtain = shape.get("curtain", False)
    podium = tier == "coalition_podium"
    b = MeshBatch(tier + " — measured walls and roof", parts)
    front_details = MeshBatch(tier + " — entries and fixtures", parts)
    roof_details = MeshBatch(tier + " — roof equipment and guards", parts)
    concrete = mats["Board-formed concrete"]
    dark = mats["Black window cassette"]
    frame = mats["Aluminum window frame"]
    cap = mats["Roof parapet cap"]
    glazing = mats["Glazed residential panes"]
    shadow_glass = mats["Glazed residential panes – shadows"]
    entry_glass = mats["Glazed amenity entrance"]
    canopy = mats["Courtyard canopy"]
    level = (top - start) / floors
    plinth = start + level * (1.03 if start == 0 else 0.03)
    is_malk = tier.startswith("7486")
    style = shape.get("marshallStyle")
    if style:
        concrete = panel_palette[0]
    recesses = {op["index"]: op for op in shape.get("edgeRecesses", [])}
    # Use the overhead photo for light-well shape and size, attached to the
    # appropriate survey roof face, with a proper lowered deck and inner lining.
    court = None
    if is_malk:
        point = (-256.2 if tier.startswith("7486B") else -259.5, -230 if tier.startswith("7486B") else -191)
        hx, hz = point[0] - origin[0], point[1] - origin[1]
        hw, hd = (4.4, 5.6) if tier.startswith("7486B") else (3.4, 5.8)
        if all(inside(hx + sx * hw, hz + sz * hd, ring, 0.55) for sx in (-1, 1) for sz in (-1, 1)):
            court = (hx, hz, hw, hd)
    sand = podium or style == "apartment" or tier.startswith(("7486A", "7485B"))
    roof_top(b, ring, top, mats, court, "Sand roof membrane" if sand else "White roof membrane")
    if start == 0:
        b.face([(x, bottom, z) for x, z in ring], concrete)

    for index, ((x, z), (nx, nz)) in enumerate(zip(ring, ring[1:] + ring[:1])):
        dx, dz = nx - x, nz - z
        length = math.hypot(dx, dz)
        if length < 0.015:
            continue
        ux, uz = dx / length, dz / length
        fx, fz = dz / length, -dx / length

        def point(u, y, depth=0):
            return x + ux * u + fx * depth, y, z + uz * u + fz * depth

        def panel(target, left, right, low, high, mat, depth=0):
            if right > left + 0.002 and high > low + 0.002:
                target.face([point(left, low, depth), point(left, high, depth), point(right, high, depth), point(right, low, depth)], mat)

        def bar(target, left, right, low, high, depth, thickness, mat):
            if right <= left or high <= low:
                return
            a = [point(left, low, depth + thickness), point(right, low, depth + thickness), point(right, low, depth), point(left, low, depth)]
            c = [point(left, high, depth + thickness), point(right, high, depth + thickness), point(right, high, depth), point(left, high, depth)]
            target.walls(a, c, mat)
            target.face(a, mat)
            target.face(c[::-1], mat)

        def drum(u, depth, low, high, radius):
            base = [point(u + radius * math.cos(k * math.tau / 24), low,
                          depth + radius * math.sin(k * math.tau / 24)) for k in range(24)]
            upper = [(px, high, pz) for px, _, pz in base]
            front_details.walls(base[::-1], upper[::-1], concrete)
            front_details.face(upper, concrete)
            for fraction in (0.24, 0.66):
                y = low + (high - low) * fraction
                band = [point(u + (radius + 0.008) * math.cos(k * math.tau / 24), y,
                              depth + (radius + 0.008) * math.sin(k * math.tau / 24)) for k in range(24)][::-1]
                front_details.walls(band, [(px, y + 0.06, pz) for px, _, pz in band], mats["Rammed earth strata"])

        arcade = recesses.get(index)
        def plinth_panel(left, right, low, high, mat):
            if not arcade:
                return panel(b, left, right, low, high, mat)
            a, c = arcade["first"] * length, arcade["last"] * length
            panel(b, left, min(right, a), low, high, mat)
            panel(b, max(left, c), right, low, high, mat)
            panel(b, max(a, left), min(c, right), max(low, arcade["top"]), high, mat)

        def entry_on_edge(entry):
            ex, ez = entry["x"] - x, entry["z"] - z
            along = ex * ux + ez * uz
            return abs(ex * fx + ez * fz) < 0.025 and 1.59 <= along <= length - 1.59

        entry = next((door for door in shape.get("entryPoints", []) if entry_on_edge(door)), None)
        roof_rail = top > 20 and length > 1.9 and not curtain
        bar(roof_details, 0, length, top - 0.07, top + 0.27, -0.14, 0.20, cap)
        if roof_rail:
            bar(roof_details, 0.06, length - 0.06, top + 0.88, top + 0.93, -0.20, 0.045, frame)
            for post in range(1, max(2, math.ceil(length / 1.8))):
                at = post * length / max(2, math.ceil(length / 1.8))
                bar(roof_details, at - 0.022, at + 0.022, top + 0.27, top + 0.9, -0.20, 0.047, frame)

        if style in ("dining", "communication") and length > 2.0:
            # Something Pacific photos (Communication) and the OceanView press images:
            # flat roof slab projecting past the wall with a pale soffit.
            bar(roof_details, 0, length, top - 0.40, top + 0.02, 0.0, 0.9 if style == "dining" else 0.6, cap)

        low, high = bottom, min(plinth, top - 0.15)
        if arcade:
            high = max(high, arcade["top"] + 0.12)
        if entry:
            u = (entry["x"] - x) * ux + (entry["z"] - z) * uz
            goody = "Goody" in entry["label"]
            width = min(3.85 if goody else 2.05, u - 0.08, length - u - 0.08)
            left, right = u - width, u + width
            lo = max(bottom + 0.03, entry["ground"])
            hi = lo + 2.72
            high = max(high, hi + 0.42)
            plinth_panel(0, left, low, high, concrete)
            plinth_panel(right, length, low, high, concrete)
            plinth_panel(left, right, low, lo, concrete)
            plinth_panel(left, right, hi, high, concrete)
            front_details.face([point(left, lo), point(left, hi), point(left, hi, -0.34), point(left, lo, -0.34)], concrete)
            front_details.face([point(right, lo, -0.34), point(right, hi, -0.34), point(right, hi), point(right, lo)], concrete)
            front_details.face([point(left, lo, -0.34), point(right, lo, -0.34), point(right, lo, 0.85), point(left, lo, 0.85)], concrete)
            panel(front_details, left, right, lo + 0.02, hi, entry_glass, -0.34)
            for edge in (left, u - 0.90, u, u + 0.90, right):
                bar(front_details, edge - 0.025, edge + 0.025, lo, hi, -0.325, 0.046, frame)
            for y in (lo + 0.11, lo + 2.2, hi - 0.035):
                bar(front_details, left, right, y, y + 0.045, -0.323, 0.048, frame)
            for side in (-1, 1):
                handle = u + side * 0.14
                bar(front_details, handle - 0.018, handle + 0.018, lo + 0.85, lo + 1.15, -0.268, 0.045, cap)
            bar(front_details, max(0, left - 0.48), min(length, right + 0.48), hi + 0.22, hi + 0.39, 0, 1.2, canopy)
            for side in (-1, 1):
                u_light = u + side * (width + 0.18)
                bar(front_details, u_light - 0.075, u_light + 0.075, lo + 1.78, lo + 1.97, 0.005, 0.06, mats["Entry fixtures and signage"])
            if goody:
                # N151 and the street photograph show a recessed glass shop
                # front beneath a charcoal sign and a tall copper fin veil.
                panel(front_details, left, right, hi + 0.06, hi + 0.91, mats["Shopfront dark ribbed metal"], 0.025)
                label("Goody’s Marketplace", point(u, hi + 0.50, 0.061), (ux, uz),
                      min(0.36, width * 1.45 / 21), cap)
                for k, (side, hue) in enumerate([(-1, "mint"), (1, "cream"), (-1, "cream"), (1, "berry")]):
                    u0 = u + side * (width * 0.61 + (0.19 if k > 1 else 0))
                    if u0 - 0.22 > left and u0 + 0.22 < right and abs(u0-u) > 0.85:
                        yy = lo + (0.7 if k < 2 else 1.64)
                        front_details.face([point(u0 + 0.23 * math.cos(t * math.tau / 20),
                                                  yy + (0.60 if k < 2 else 0.25) * math.sin(t * math.tau / 20), -0.309)
                                            for t in reversed(range(20))], mats["Shopfront " + hue + " graphic"])
                band_left, band_right = max(0, left - 1.25), min(length, right + 1.25)
                band_low = max(hi + 1, high)
                band_top = min(top - 0.16, band_low + 3.55)
                panel(front_details, band_left, band_right, band_low, band_top, mats["Shopfront dark ribbed metal"], 0.14)
                count = max(2, round((band_right - band_left) / 0.48))
                for k in range(count):
                    at = band_left + (k + 0.5) * (band_right - band_left) / count
                    bar(front_details, at - 0.044, at + 0.044, band_low, band_top, 0.14, 0.29,
                        panel_palette[k % len(panel_palette)])
                for at in (left - 0.75, right + 0.75):
                    if 0.75 < at < length - 0.75:
                        drum(at, -0.17, lo, min(top - 0.10, hi + 0.45), 0.67)
            else:
                if style == "peterson":
                    bar(front_details, max(0, left - 2.2), min(length, right + 2.2), hi + 0.08, hi + 1.28, 0.0, 1.35, mats["Weathered timber fascia"])
                title = entry["label"].split(" Entrance")[0].replace(" Courtyard", "").replace(" Gavel Green", "").replace(" Ridge Walk", "").replace(" Southeast Lobby", "")
                size = min(0.27, 5.2 / max(1, len(title)))
                label(title, point(u, min(top + 0.12, hi + 0.49), 0.014), (ux, uz), size, frame)
        elif style == "apartment":
            # Photos show square punched openings in smooth pale walls and
            # mostly blind narrow stair returns, without storefront glazing.
            levels = max(1, floors)
            for story in range(levels):
                y0 = story * level
                y1 = (story + 1) * level
                if length < 4:
                    panel(b, 0, length, bottom if story == 0 else y0, y1, panel_palette[0])
                    continue
                bays = max(1, round(length / 3.45))
                for bay in range(bays):
                    a, c = length * bay / bays, length * (bay + 1) / bays
                    center = a + (c-a) * (0.56 if (index + story) % 3 else 0.44)
                    width = min(0.57, (c-a) * 0.31)
                    sill, head = y0 + min(0.91, level*0.31), min(y1 - 0.28, y0 + 2.1)
                    cream = panel_palette[(index + bay) % 2]
                    panel(b, a, c, bottom if story == 0 else y0, sill, cream)
                    panel(b, a, c, head, y1, cream)
                    panel(b, a, center-width, sill, head, cream)
                    panel(b, center+width, c, sill, head, cream)
                    panel(b, center-width, center+width, sill, head, glazing, -0.105)
                    for x0 in (center-width, center, center+width):
                        bar(b, x0 - 0.018, x0 + 0.018, sill, head, -0.09, 0.045, frame)
                    bar(b, center-width-0.045, center+width+0.045, sill - 0.038, sill, -0.04, 0.1, cap)
            continue
        elif style == "dining":
            # OceanView press photos: stucco piers and clerestory strips under the dining
            # level, which is a floor-to-ceiling glass wall in charcoal frames.
            wall_mat = panel_palette[index % 3]
            if length < 2.4:
                panel(b, 0, length, bottom, top, wall_mat)
                continue
            glass_y0 = start + level * max(1, floors - 1)
            panel(b, 0, length, bottom, glass_y0, wall_mat)
            for story in range(max(0, floors - 1)):
                y0 = start + story * level
                c_lo, c_hi = y0 + level * 0.52, y0 + level * 0.52 + 0.55
                strips = max(1, round(length / 5.2))
                for k in range(strips):
                    a = length * (k + 0.18) / strips
                    c = length * (k + 0.82) / strips
                    panel(b, a, c, c_lo, c_hi, shadow_glass, -0.12)
                    bar(b, a, c, c_hi, c_hi + 0.04, -0.02, 0.2, frame)
            piers = max(1, round(length / 7.5))
            cursor = 0.0
            for k in range(piers + 1):
                a = length * k / piers
                pier_w = 0.55 if 0 < k < piers else 0.25
                lo_u, hi_u = max(0.0, a - pier_w), min(length, a + pier_w)
                if lo_u > cursor + 0.2:
                    panel(b, cursor, lo_u, glass_y0 + 0.25, top - 0.45, glazing, -0.12)
                    panel(b, cursor, lo_u, glass_y0, glass_y0 + 0.25, wall_mat)
                    panel(b, cursor, lo_u, top - 0.45, top, wall_mat)
                    mullions = max(1, round((lo_u - cursor) / 1.5))
                    for m in range(mullions + 1):
                        at = cursor + (lo_u - cursor) * m / mullions
                        bar(b, at - 0.03, at + 0.03, glass_y0 + 0.25, top - 0.45, -0.14, 0.09, frame)
                    bar(b, cursor, lo_u, glass_y0 + 0.25 + (top - 0.45 - glass_y0 - 0.25) * 0.5 - 0.03,
                        glass_y0 + 0.25 + (top - 0.45 - glass_y0 - 0.25) * 0.5 + 0.03, -0.14, 0.09, frame)
                if hi_u > lo_u:
                    panel(b, lo_u, hi_u, glass_y0, top, wall_mat, 0.04)
                cursor = max(cursor, hi_u)
            continue
        elif style in ("institutional", "peterson", "cogsci", "communication"):
            # Commons photographs of Peterson Hall and the Cognitive Science Building:
            # cream stucco boxes with ribbon glazing under projecting louvre canopies.
            wall_mat = panel_palette[index % 3]
            if length < 2.4:
                panel(b, 0, length, bottom, top, wall_mat)
                continue
            cursor_y = bottom
            for story in range(max(1, floors)):
                y0 = story * level
                band_lo, band_hi = y0 + 0.95, min(y0 + 2.15, top - 0.42)
                if band_hi - band_lo < 0.55:
                    continue
                panel(b, 0, length, cursor_y, band_lo, wall_mat)
                cursor_y = band_hi
                piers = max(1, int(length // 4.8))
                cursor = 0.0
                for k in range(piers):
                    a = 0.45 + (length - 0.9) * k / piers
                    c = 0.45 + (length - 0.9) * (k + 1) / piers - 0.55
                    if c - a < 0.8:
                        continue
                    panel(b, cursor, a, band_lo, band_hi, wall_mat)
                    panel(b, a, c, band_lo, band_hi, glazing if (k + story) % 2 else shadow_glass, -0.14)
                    for edge in (a, c):
                        b.face([point(edge, band_lo), point(edge, band_hi), point(edge, band_hi, -0.14), point(edge, band_lo, -0.14)], frame)
                    bar(b, a, c, band_hi, band_hi + 0.05, -0.02, 0.30, mats["Corrugated metal canopy"])
                    bar(b, a, c, band_lo - 0.05, band_lo, -0.02, 0.09, frame)
                    cursor = c
                panel(b, cursor, length, band_lo, band_hi, wall_mat)
            panel(b, 0, length, cursor_y, top, wall_mat)
            if style == "cogsci" and length > 7 and index % 3 == 0:
                panel(b, length * 0.5 - 1.2, length * 0.5 + 1.2, bottom + 3.4, min(top - 0.5, bottom + 6.2), mats["Glass block"], 0.03)
            continue
        elif start == 0 and length > 7.0 and not curtain and not arcade:
            # Recess glazed storefronts in the taller lower concrete storey.
            intervals = max(1, round(length / 5.7))
            for bay in range(intervals):
                a, c = length * bay / intervals, length * (bay + 1) / intervals
                jamb = min(1.18, (c - a) * 0.23)
                left, right = a + jamb, c - jamb
                foot, head = min(high - 0.30, start + 0.32), high - 0.37
                panel(b, a, c, low, foot, concrete)
                panel(b, a, left, foot, head, concrete)
                panel(b, right, c, foot, head, concrete)
                panel(b, a, c, head, high, concrete)
                panel(b, left, right, foot, head, entry_glass, -0.11)
                for k in range(3):
                    at = left + (right - left) * k / 2
                    bar(b, at - 0.023, at + 0.023, foot, head, -0.09, 0.055, frame)
        else:
            plinth_panel(0, length, low, high, concrete if start == 0 else panel_palette[0])
            if start == 0 and not curtain and length > 3.0 and not arcade:
                # Rammed-earth / sandstone plinth (HMC photos N151, N159, N168): fine
                # horizontal strata bands plus panel joints.
                y = low + 0.3
                while y < high - 0.2:
                    panel(b, 0.02, length - 0.02, y, y + 0.11, mats["Rammed earth strata"], 0.006)
                    y += 0.42 if is_malk else 0.62
                joint = 2.4
                while joint < length - 0.3:
                    panel(b, joint, joint + 0.026, low + 0.05, high - 0.1, mats["Dark plinth"], 0.009)
                    joint += 2.4

        if arcade:
            left, right = arcade["first"] * length, arcade["last"] * length
            depth, soffit = arcade["depth"], arcade["top"]
            panel(front_details, left, right, low, soffit, concrete, -depth)
            for at in (left, right):
                side = [point(at, low), point(at, low, -depth), point(at, soffit, -depth), point(at, soffit)]
                front_details.face(side if at == right else side[::-1], concrete)
            front_details.face([point(left, soffit), point(left, soffit, -depth),
                                point(right, soffit, -depth), point(right, soffit)], mats["Dark plinth"])
            # HMC N168: recessed glazed lobby with lift doors behind widely spaced round columns.
            span = right - left
            lo_g = low + 0.12
            panel(front_details, left + span * 0.18, left + span * 0.62, lo_g, soffit - 0.45, mats["Glazed amenity entrance"], -depth + 0.04)
            for k in range(0, 9):
                at = left + span * 0.18 + span * 0.44 * k / 8
                bar(front_details, at - 0.025, at + 0.025, lo_g, soffit - 0.45, -depth + 0.05, 0.05, frame)
            for yy in (lo_g, soffit - 0.5):
                bar(front_details, left + span * 0.18, left + span * 0.62, yy, yy + 0.05, -depth + 0.05, 0.05, frame)
            for at in (left + span * 0.72, left + span * 0.82):
                panel(front_details, at - 0.55, at + 0.55, lo_g, lo_g + 2.2, mats["Entry fixtures and signage"], -depth + 0.04)
            columns = max(3, round(span / 4.6))
            for k in range(columns + 1):
                drum(left + span * (k + 0.5) / (columns + 1), -depth * 0.12, low, soffit, 0.3)
            for fraction in (0.29, 0.71):
                at = left + (right-left)*fraction
                bar(front_details, at-0.13, at+0.13, soffit-0.03, soffit-0.014, -1.25, 0.22, cap)
        base = high
        count = max(1, round(length / shape["bayWidth"]))
        if length < 1.4:
            panel(b, 0, length, base, top, cap if length < 0.35 else panel_palette[index % 3])
            continue
        if is_malk and not curtain:
            # HMC photo N168: continuous recessed glazing behind deep, staggered
            # vertical copper fins; the ground storey is the rammed-earth base.
            for floor in range(floors - 1):
                y0 = max(base, start + level * (floor + 1))
                y1 = min(top, start + level * (floor + 2))
                if y1 - y0 < 0.3:
                    continue
                panel(b, 0, length, y0, y1, dark, -0.04)
                panel(b, 0, length, y0 + 0.5, y1 - 0.55, glazing, -0.17)
                panel(b, 0, length, y0, y0 + 0.07, frame, 0.02)
                m = 0
                while m * 1.3 < length:
                    bar(b, m * 1.3 - 0.02, m * 1.3 + 0.02, y0 + 0.5, y1 - 0.55, -0.16, 0.05, frame)
                    m += 1
                fins = max(2, int(length / 0.62))
                for k in range(fins):
                    u = (k + 0.5) * length / fins
                    twist = (k * 7 + floor * 3 + index * 5) % 6
                    depth = 0.30 + 0.07 * twist
                    top_f = y1 - (0.0 if (k + floor) % 3 else 0.6)
                    low_f = y0 + (0.0 if (k * 2 + floor) % 4 else 0.45)
                    bar(b, u - 0.026, u + 0.026, low_f, top_f, 0.0, depth, panel_palette[(k * 3 + floor * 2) % 5])
            panel(b, 0, length, top - 0.02, top, cap, 0.02)
            continue
        for floor in range(floors if start else floors - 1):
            real_floor = floor + (1 if start == 0 else 0)
            y0 = max(base, start + level * real_floor)
            y1 = min(top, start + level * (real_floor + 1))
            h = y1 - y0
            if h < 0.23:
                continue
            panel(b, 0, length, y0, y0 + 0.032, dark)
            for bay in range(count):
                a, c = length * bay / count, length * (bay + 1) / count
                width = c - a
                pattern = (real_floor * 3 + bay * 5 + index * 7) % 11
                color = panel_palette[(bay + index * 3) % 5]
                alternate = panel_palette[(bay + pattern + 2) % 5]
                if curtain:
                    panel(b, a, c, y0, y1, glazing if bay % 3 else shadow_glass, -0.10)
                    panel(b, a, a + 0.055, y0, y1, frame, 0.009)
                    panel(b, a, c, y1 - 0.10, y1, frame, 0.011)
                    continue
                # Stagger individual opaque windows into continuous strips.
                # The east-facing return of the pale tower has smaller panes.
                side = 0.59 if (bay + real_floor // 3) % 3 else 0.44
                center = a + width * side
                pane = width * (0.67 if podium else (0.49 if width > 1.55 else 0.58))
                left, right = max(a + 0.09, center - pane / 2), min(c - 0.10, center + pane / 2)
                sill = y0 + h * (0.21 if podium else 0.28)
                head = y0 + h * (0.87 if is_malk else 0.88)
                # Alianza reads as continuous charcoal window stacks between
                # pale stone piers in the oblique 3D view.
                stack = (tier.startswith("7483A") and (bay + index) % 4 == 2) or \
                    (tier.startswith(("7484A", "7485", "7486")) and (bay + index) % 3 == 1 and not curtain)
                if stack:
                    sill, head = y0 + 0.07, y1 - 0.03
                # Full-height cladding strips separated by shadow joints.
                panel(b, a + 0.024, left, y0 + 0.037, y1 - 0.014, color, 0.03)
                panel(b, right, c - 0.025, y0 + 0.037, y1 - 0.014, alternate, 0.042)
                # Dark cassettes read as the shaded window reveals in the
                # oblique views, keeping the vertical stack emphasis.
                spandrel = dark
                panel(b, left, right, y0 + 0.035, sill, spandrel)
                panel(b, left, right, head, y1 - 0.014, spandrel)
                panel(b, left, right, sill, head, glazing if pattern < 8 else shadow_glass, -0.085)
                b.face([point(left, sill), point(left, head), point(left, head, -0.085), point(left, sill, -0.085)], frame)
                b.face([point(right, sill, -0.085), point(right, head, -0.085), point(right, head), point(right, sill)], frame)
                for y in (sill, head - 0.027):
                    panel(b, left, right, y, y + 0.027, frame, -0.041)
                if width > 1.64:
                    at = left + (right - left) * (0.69 if pattern % 2 else 0.49)
                    panel(b, at - 0.018, at + 0.018, sill, head, frame, -0.022)
                # Beam-shaped vents and top awning hardware beneath every pane.
                if not stack:
                    panel(b, left - 0.035, right + 0.035, sill - 0.108, sill - 0.067, frame, 0.034)
                if is_malk and floor == 0:
                    for fin in (a + 0.12, c - 0.12):
                        bar(b, fin - 0.046, fin + 0.046, y0 + 0.06, top - 0.08, 0.043, 0.23, color)
                elif (pattern % 3 or tier.startswith(("7483", "7484B"))) and not is_malk and not stack:
                    # One open hood above each cassette. Keep the visible lip
                    # and its pitched sheet without buried back/cap triangles.
                    a0, c0 = left - 0.06, right + 0.055
                    b.face([point(a0, head + 0.085), point(a0, head + 0.067, 0.16),
                            point(c0, head + 0.067, 0.16), point(c0, head + 0.085)], frame)
                    panel(b, a0, c0, head + 0.036, head + 0.068, frame, 0.16)

    if not curtain:
        roof_machines(roof_details, ring, top, equipment, mats, court)
    b.finish()
    front_details.finish()
    roof_details.finish()


def roof_machines(batch, ring, top, equipment, mats, courtyard):
    steel = mats["Service equipment"]
    dark = mats["Mechanical grilles"]
    cap = mats["Roof parapet cap"]
    # Fit trace groups from the orthophoto to the site envelope. The
    # source is east/north displaced on high roofs by camera parallax.
    correction = (-top * 0.13, top * 0.07)
    locs = []
    for px, pz in equipment:
        x, z = px + correction[0], pz + correction[1]
        if not inside(x, z, ring, 1.1):
            continue
        if courtyard and abs(x - courtyard[0]) < courtyard[2] + 1.0 and abs(z - courtyard[1]) < courtyard[3] + 1.0:
            continue
        if any(math.hypot(x - qx, z - qz) < 2.0 for qx, qz in locs):
            continue
        locs.append((x, z))
    # Overhead and oblique views show dense rooftop units spread across every
    # roof plate, so top up the traced groups with a seeded scatter.
    area = abs(sum(ring[i][0] * ring[(i + 1) % len(ring)][1] - ring[(i + 1) % len(ring)][0] * ring[i][1]
                   for i in range(len(ring)))) / 2
    want = max(3, min(28, int(area / 140)))
    seed = int(abs(ring[0][0] * 7919 + ring[0][1] * 104729 + top * 31)) % 2147483647 or 1
    xs0, xs1 = min(p[0] for p in ring), max(p[0] for p in ring)
    zs0, zs1 = min(p[1] for p in ring), max(p[1] for p in ring)
    for _ in range(400):
        if len(locs) >= want:
            break
        seed = (seed * 48271) % 2147483647
        x = xs0 + (xs1 - xs0) * (seed % 10007) / 10007
        seed = (seed * 48271) % 2147483647
        z = zs0 + (zs1 - zs0) * (seed % 10007) / 10007
        if not inside(x, z, ring, 2.4):
            continue
        if courtyard and abs(x - courtyard[0]) < courtyard[2] + 1.6 and abs(z - courtyard[1]) < courtyard[3] + 1.6:
            continue
        if any(math.hypot(x - qx, z - qz) < 5.4 for qx, qz in locs):
            continue
        locs.append((x, z))
    if top > 20 and area > 120:
        # Lift/stair overrun housings stand above the main roof plate.
        cx = sum(p[0] for p in ring) / len(ring)
        cz = sum(p[1] for p in ring) / len(ring)
        core = next(((cx + dx, cz + dz) for dx, dz in ((0, 0), (4, 0), (-4, 0), (0, 4), (0, -4), (8, 3), (-8, -3))
                     if inside(cx + dx, cz + dz, ring, 4.2)), None)
        if core and all(math.hypot(core[0] - qx, core[1] - qz) > 4.0 for qx, qz in locs[:3]):
            x, z = core
            batch.box(x - 2.6, x + 2.6, top + 0.03, top + 1.36, z - 1.9, z + 1.9, steel)
            batch.box(x - 2.7, x + 2.7, top + 1.36, top + 1.45, z - 2.0, z + 2.0, cap)
            for k in range(6):
                batch.box(x - 2.2 + k * 0.78, x - 1.94 + k * 0.78, top + 0.3, top + 1.15, z - 1.93, z - 1.89, dark)
    if not locs:
        x = sum(p[0] for p in ring) / len(ring)
        z = sum(p[1] for p in ring) / len(ring)
        if inside(x, z, ring, 2):
            locs.append((x, z))
    pads = mats["Roof walkway pads"]
    glass = mats["Roof light well"]
    for i, (x, z) in enumerate(locs):
        kind = i % 6
        w, d = (3.5, 2.1) if kind in (0, 3) else (2.3, 1.55)
        h = 1.2 if kind in (0, 3) else (0.66 if i % 3 else 0.9)
        if all(inside(x + dx, z + dz, ring, 0.12) for dx in (-2.4, 2.4) for dz in (-1.5, 1.5)):
            batch.face([(x - 2.4, top + 0.022, z - 1.5), (x - 2.4, top + 0.022, z + 1.5),
                        (x + 2.4, top + 0.022, z + 1.5), (x + 2.4, top + 0.022, z - 1.5)], pads)
        if kind == 4:
            # Flush roof skylight with a raised curb, as seen on the plates.
            batch.box(x - 1.5, x + 1.5, top + 0.03, top + 0.3, z - 0.95, z + 0.95, cap)
            batch.box(x - 1.38, x + 1.38, top + 0.3, top + 0.34, z - 0.83, z + 0.83, glass)
            continue
        batch.box(x - w / 2, x + w / 2, top + 0.04, top + h, z - d / 2, z + d / 2, steel)
        batch.box(x - w / 2 - 0.03, x + w / 2 + 0.03, top + h, top + h + 0.075, z - d / 2 - 0.03, z + d / 2 + 0.03, cap)
        for k in range(5):
            height = top + 0.16 + h * 0.10 * k
            batch.box(x - w * 0.34, x + w * 0.34, height, height + 0.026, z - d / 2 - 0.025, z - d / 2 + 0.03, dark)
        if kind in (0, 3):
            # Fan housings on the large units.
            for fx in (-0.9, 0.9):
                batch.box(x + fx - 0.5, x + fx + 0.5, top + h + 0.075, top + h + 0.2, z - 0.5, z + 0.5, dark)
        if kind in (1, 2, 5):
            # Vent stacks beside the small units.
            for sx in (-1, 1):
                vx = x + sx * (w / 2 + 0.55)
                if inside(vx, z, ring, 0.5):
                    batch.box(vx - 0.2, vx + 0.2, top + 0.04, top + 1.05, z - 0.2, z + 0.2, steel)
                    batch.box(vx - 0.27, vx + 0.27, top + 1.05, top + 1.12, z - 0.27, z + 0.27, cap)
        if i % 3 == 0:
            for sign in (-1, 1):
                end = x + sign * 3.1
                if inside(end, z + 0.3, ring, 0.55):
                    edge = x + sign * w * 0.25
                    batch.box(min(edge, end), max(edge, end), top + 0.34, top + 0.73, z + 0.03, z + 0.61, steel)
                    batch.box(end - 0.19, end + 0.19, top + 0.13, top + 0.42, z + 0.03, z + 0.61, steel)
