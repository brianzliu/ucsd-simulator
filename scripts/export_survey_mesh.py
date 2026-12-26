"""Blender worker for the campus surveyed building mesh pipeline."""

import json
import math
import sys
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from model_price_west_stores import STORE_MATERIALS, build_store_edge, build_store_sign


def build_shell(data):
    """Build walls with actual openings and recessed panes along each surveyed edge."""
    materials = []
    for name, color, roughness, metallic in (
        ("Survey concrete", (0.61, 0.57, 0.49), 0.88, 0.0),
        ("Roof membrane", (0.40, 0.39, 0.36), 0.94, 0.0),
        ("Windows", (0.12, 0.20, 0.24), 0.21, 0.36),
        ("Frames", (0.24, 0.16, 0.14), 0.61, 0.35),
        ("Sunshades", (0.23, 0.26, 0.27), 0.64, 0.28),
        ("Curtain wall glass", (0.33, 0.52, 0.62), 0.12, 0.66),
        ("Oxide red surround", (0.38, 0.11, 0.09), 0.47, 0.30),
        ("Glazing grid", (0.12, 0.15, 0.16), 0.46, 0.45),
        ("Price West aluminum", (0.68, 0.70, 0.67), 0.34, 0.48),
        ("Price West roof", (0.69, 0.68, 0.64), 0.89, 0.0),
        ("Solar panels", (0.055, 0.095, 0.16), 0.32, 0.45),
        *STORE_MATERIALS,
    ):
        material = bpy.data.materials.new(name)
        material.use_nodes = True
        material.diffuse_color = (*color, 1)
        shader = material.node_tree.nodes.get("Principled BSDF")
        shader.inputs["Base Color"].default_value = (*color, 1)
        shader.inputs["Roughness"].default_value = roughness
        shader.inputs["Metallic"].default_value = metallic
        if name == "Storefront glass":
            # Translucent panes: interiors read through the glass (glTF BLEND).
            shader.inputs["Alpha"].default_value = 0.42
        materials.append(material)

    for volume in data["volumes"]:
        vertices, faces, indices = [], [], []

        def face(points, material):
            first = len(vertices)
            vertices.extend((x, -z, y) for x, y, z in points)
            faces.append(tuple(range(first, len(vertices))))
            indices.append(material)

        ring = volume["ring"]
        roof = volume["top"]
        grade = volume["floorBase"]
        foundation = volume["bottom"]
        floors = volume["floors"]
        floor_height = (roof - grade) / floors
        price = volume.get("priceWest", False)
        arc = {tuple(point) for point in volume.get("arc", [])}
        face([(x, roof, z) for x, z in reversed(ring)], 9 if price else 1)

        def inside(x, z):
            return sum(
                (az > z) != (bz > z) and x < ax + (bx - ax) * (z - az) / (bz - az)
                for (ax, az), (bx, bz) in zip(ring, ring[1:] + ring[:1])
            ) % 2 == 1

        if price:
            # The aerial photographs show parallel banks on both pale roofs.
            for x in range(math.ceil(min(p[0] for p in ring)) + 6, int(max(p[0] for p in ring)) - 4, 10):
                for z in range(math.ceil(min(p[1] for p in ring)) + 3, int(max(p[1] for p in ring)) - 2, 4):
                    if abs(z) > 12 and all(inside(x + dx, z + dz) for dx in (-1, 3.4) for dz in (-1, 4.6)):
                        for bay in range(3):
                            start = z + bay * 1.2
                            face([(x, roof + 0.28, start), (x, roof + 0.28, start + 1.15),
                                  (x + 2.4, roof + 0.68, start + 1.15), (x + 2.4, roof + 0.68, start)], 10)

        face([(x, foundation, z) for x, z in ring], 0)

        entries = {}
        for entry in volume.get("entrances", []):
            def projection(index):
                x, z = ring[index]
                nx, nz = ring[(index + 1) % len(ring)]
                edge = math.hypot(nx - x, nz - z)
                t = ((entry["x"] - x) * (nx - x) + (entry["z"] - z) * (nz - z)) / edge
                nearest = min(edge, max(0, t))
                error = math.hypot(entry["x"] - x - (nx - x) * nearest / edge,
                                   entry["z"] - z - (nz - z) * nearest / edge)
                return error, nearest

            edge = min(range(len(ring)), key=lambda index: projection(index)[0])
            gap, u = projection(edge)
            if gap > 3:
                raise ValueError(f"Entrance {entry['id']} is not on the facade")
            entries[edge] = (entry, u)

        # Storefronts (Price Center West tenants) take over the facade edge nearest their entrance.
        store_edges = {}
        for store in volume.get("storefronts", []):
            def store_gap(index):
                sx, sz = ring[index]
                tx, tz = ring[(index + 1) % len(ring)]
                span = math.hypot(tx - sx, tz - sz)
                t = max(0, min(span, ((store["x"] - sx) * (tx - sx) + (store["z"] - sz) * (tz - sz)) / span))
                return math.hypot(store["x"] - sx - (tx - sx) * t / span, store["z"] - sz - (tz - sz) * t / span), t
            edge = min(range(len(ring)), key=lambda index: store_gap(index)[0])
            gap, u = store_gap(edge)
            if gap > 3:
                raise ValueError(f"Store {store['id']} is not on the facade")
            store_edges.setdefault(edge, []).append({**store, "u": u})

        for i, (x, z) in enumerate(ring):
            nx, nz = ring[(i + 1) % len(ring)]
            length = math.hypot(nx - x, nz - z)
            dx, dz = (nx - x) / length, (nz - z) / length

            def point(u, y, offset=0):
                return (x + dx * u + dz * offset, y, z + dz * u - dx * offset)

            def panel(left, right, low, high, material=0, offset=0):
                if right > left and high > low:
                    face([point(left, low, offset), point(left, high, offset),
                          point(right, high, offset), point(right, low, offset)], material)

            if price:
                panel(0, length, roof - 0.22, roof + 0.16, 8, 0.10)
            if (x, z) in arc and (nx, nz) in arc:
                balcony = volume["balcony"]
                glass_top = roof - 1.7
                panel(0, length, foundation, balcony)
                panel(0, length, balcony, glass_top, 5, -0.018)
                if 8.0 <= min(x, nx) <= 12.0:
                    panel(0, length, balcony + 0.07, balcony + 2.05, 2, 0.025)
                    for u in (0.18, length - 0.18):
                        panel(u - 0.018, u + 0.018, balcony + 0.87, balcony + 1.19, 8, 0.09)

                face([point(0, glass_top), point(0, roof, -0.6),
                      point(length, roof, -0.6), point(length, glass_top)], 5)
                for y in (balcony + 0.12, balcony + 2.0, balcony + 3.2, balcony + 4.4, glass_top):
                    panel(0, length, y - 0.05, y + 0.05, 8, 0.047)
                for u in (0.015, length * 0.5, length - 0.015):
                    panel(u - 0.071, u + 0.071, balcony, glass_top, 8, 0.06)
                    face([point(u - 0.04, glass_top, 0.06), point(u - 0.04, roof, -0.54),
                          point(u + 0.04, roof, -0.54), point(u + 0.04, glass_top, 0.06)], 8)
                continue

            if i in store_edges:
                build_store_edge(face, (x, z, nx, nz), roof, foundation, store_edges[i])
                continue

            if i in entries:
                entry, u = entries[i]
                y = entry["ground"] - 0.015
                half = min(2.32, u - 0.25, length - u - 0.25)
                if half < 1:
                    raise ValueError(f"Insufficient wall span for {entry['id']}")
                lo, hi = u - half, u + half
                head = y + 3.52
                floor_top = grade + floor_height
                panel(0, lo, foundation, floor_top)
                panel(hi, length, foundation, floor_top)
                panel(lo, hi, foundation, y)
                panel(lo, hi, head, floor_top)
                # Reveal, vestibule, threshold, glazed transom and paired
                # entry leaves sit inside the opening at the mapped portal.
                recess = -0.48
                face([point(lo, y), point(lo, y, recess), point(lo, head, recess), point(lo, head)], 0)
                face([point(hi, y), point(hi, head), point(hi, head, recess), point(hi, y, recess)], 0)
                face([point(lo, y), point(hi, y), point(hi, y, recess), point(lo, y, recess)], 4)
                face([point(lo, head), point(lo, head, recess), point(hi, head, recess), point(hi, head)], 0)
                panel(lo, hi, y, head, 5, recess)
                for joint in (lo + 0.025, u - 1.04, u, u + 1.04, hi - 0.025):
                    panel(joint - 0.027, joint + 0.027, y, head, 7, recess + 0.025)
                for rail_y in (y + 0.08, y + 2.30, y + 3.06, head - 0.04):
                    panel(lo, hi, rail_y - 0.035, rail_y + 0.035, 7, recess + 0.025)
                for handle in (u - 0.15, u + 0.15):
                    panel(handle - 0.021, handle + 0.021, y + 0.91, y + 1.31, 4, recess + 0.09)
                canopy_lo, canopy_hi = lo - 0.16, hi + 0.16
                canopy_y = head + 0.04
                panel(canopy_lo, canopy_hi, canopy_y, canopy_y + 0.21, 4, 1.33)
                face([point(canopy_lo, canopy_y), point(canopy_hi, canopy_y),
                      point(canopy_hi, canopy_y, 1.33), point(canopy_lo, canopy_y, 1.33)], 4)
                face([point(canopy_lo, canopy_y + 0.21), point(canopy_lo, canopy_y + 0.21, 1.33),
                      point(canopy_hi, canopy_y + 0.21, 1.33), point(canopy_hi, canopy_y + 0.21)], 4)
            else:
                panel(0, length, foundation, grade)
            # The deep glazing bays and pointed piers at Warren Mall hide
            # most of the upper curtain wall from eye-level photographs.
            mall = volume.get("mallFacade", False)
            front = -dx > 0.8
            mid_z = (z + nz) / 2
            pier = mall and front and mid_z > 11.6 and 3.2 <= length <= 5.5
            inner_front = mall and front and mid_z < 6 and length > 4
            if volume["curtain"] or inner_front:
                foot = grade + (floor_height if i in entries else 3.4 if inner_front else 0.07)
                inset = min(0.21, length * 0.09)
                # Tall facade panels are continuous across floor slabs.
                if i not in entries:
                    panel(0, length, grade, foot)
                lo, hi = inset, length - inset
                low, high = foot + inset, roof - inset
                if high <= low or hi <= lo:
                    continue
                # The red band appears between panes and coping on the
                # primary elevation. The thin grid sits proud of the glass.
                panel(0, lo, foot, roof, 6)
                panel(hi, length, foot, roof, 6)
                panel(lo, hi, foot, low, 6)
                panel(lo, hi, high, roof, 6)
                panel(lo, hi, low, high, 5, -0.018)
                columns = max(1, round((hi - lo) / 1.5))
                rows = max(1, round((high - low) / 1.65))
                for col in range(1, columns):
                    u = lo + (hi - lo) * col / columns
                    panel(u - 0.022, u + 0.022, low, high, 7, 0.035)
                for row in range(1, rows):
                    y = low + (high - low) * row / rows
                    panel(lo, hi, y - 0.022, y + 0.022, 7, 0.035)
                continue
            if pier:
                # Reference piers are largely blind concrete above three
                # stacked openings, with a deep reveal and a broad lintel.
                lo, hi = length * 0.23, length * 0.77
                panel(0, lo, grade, roof)
                panel(hi, length, grade, roof)
                y = grade
                for sill in (2.2, 5.65, 9.1):
                    head = sill + 1.65
                    panel(lo, hi, y, sill)
                    panel(lo, hi, sill, head, 2, -0.32)
                    panel(length / 2 - 0.032, length / 2 + 0.032, sill, head, 6, -0.29)
                    face([point(lo, sill), point(lo, sill, -0.32),
                          point(lo, head, -0.32), point(lo, head)], 0)
                    face([point(hi, sill), point(hi, head),
                          point(hi, head, -0.32), point(hi, sill, -0.32)], 0)
                    face([point(lo, sill), point(hi, sill),
                          point(hi, sill, -0.32), point(lo, sill, -0.32)], 0)
                    face([point(lo, head), point(lo, head, -0.32),
                          point(hi, head, -0.32), point(hi, head)], 4)
                    y = head
                panel(lo, hi, y, roof)
                continue
            if length < 3.0:
                panel(0, length, grade, roof)
                continue
            margin = min(0.54, length / 6)
            span = length - 2 * margin
            bays = max(1, round(span / volume["bayWidth"]))
            panel(0, margin, grade, roof)
            panel(length - margin, length, grade, roof)
            for floor in range(1 if i in entries else 0, floors):
                floor_y = grade + floor * floor_height
                sill = floor_y + floor_height * (0.32 if mall else 0.25)
                lintel = floor_y + floor_height * (0.75 if mall else 0.83)
                panel(margin, length - margin, floor_y, sill)
                panel(margin, length - margin, lintel, floor_y + floor_height)
                for bay in range(bays):
                    left = margin + span * bay / bays
                    right = margin + span * (bay + 1) / bays
                    jamb = min(0.045 if mall else 0.16, (right - left) * 0.14)
                    lo, hi = left + jamb, right - jamb
                    depth = -0.31 if mall else -0.20
                    panel(left, lo, sill, lintel, 3)
                    panel(hi, right, sill, lintel, 3)
                    panel(lo, hi, sill, lintel, 2, depth)
                    face([point(lo, sill), point(lo, sill, depth),
                          point(lo, lintel, depth), point(lo, lintel)], 0)
                    face([point(hi, sill), point(hi, lintel),
                          point(hi, lintel, depth), point(hi, sill, depth)], 0)
                    face([point(lo, sill), point(hi, sill),
                          point(hi, sill, depth), point(lo, sill, depth)], 0)
                    face([point(lo, lintel), point(lo, lintel, depth),
                          point(hi, lintel, depth), point(hi, lintel)], 0)

                if volume["sunshades"] and floor > 0:
                    low, high = lintel + 0.04, lintel + 0.16
                    lo, hi, out = margin, length - margin, 0.78
                    panel(lo, hi, low, high, 4, out)
                    face([point(lo, high), point(lo, high, out),
                          point(hi, high, out), point(hi, high)], 4)
                    face([point(lo, low), point(hi, low),
                          point(hi, low, out), point(lo, low, out)], 4)
                    face([point(lo, low), point(lo, low, out),
                          point(lo, high, out), point(lo, high)], 4)
                    face([point(hi, low), point(hi, high),
                          point(hi, high, out), point(hi, low, out)], 4)

        # Raised tenant lettering mounted on the facade edge nearest each sign anchor.
        for sign in volume.get("signs", []):
            sign_edge = min(range(len(ring)), key=lambda index: abs(
                (ring[(index + 1) % len(ring)][0] - ring[index][0]) * (sign["z"] - ring[index][1]) -
                (ring[(index + 1) % len(ring)][1] - ring[index][1]) * (sign["x"] - ring[index][0])) /
                math.hypot(ring[(index + 1) % len(ring)][0] - ring[index][0], ring[(index + 1) % len(ring)][1] - ring[index][1]))
            build_store_sign(face, (*ring[sign_edge], *ring[(sign_edge + 1) % len(ring)]), roof, foundation, sign)

        mesh = bpy.data.meshes.new(volume["id"])
        mesh.from_pydata(vertices, [], faces)
        mesh.update()
        for material in materials:
            mesh.materials.append(material)
        uv_layer = mesh.uv_layers.new(name="Facade UV")
        for polygon, slot in zip(mesh.polygons, indices):
            polygon.material_index = slot
            normal = polygon.normal
            tangent_axis = 0 if abs(normal.y) > abs(normal.x) else 1
            for loop_id in polygon.loop_indices:
                co = mesh.vertices[mesh.loops[loop_id].vertex_index].co
                if abs(normal.z) > 0.65:
                    uv_layer.data[loop_id].uv = (co.x / 4.0, co.y / 3.8)
                else:
                    uv_layer.data[loop_id].uv = (co[tangent_axis] / 4.0, co.z / 3.8)
        obj = bpy.data.objects.new(volume["id"], mesh)
        bpy.context.scene.collection.objects.link(obj)


def load_alignment(data):
    """Find a scale, rotation and translation from labeled control point pairs."""
    import numpy as np

    source = np.array(data["source"], dtype=float)
    target = np.array(data["target"], dtype=float)
    source_center = source.mean(axis=0)
    target_center = target.mean(axis=0)
    a, b = source - source_center, target - target_center
    if np.linalg.matrix_rank(a) < 2 or np.linalg.matrix_rank(b) < 2:
        raise ValueError("Survey control points must be non-collinear")
    u, singular, vt = np.linalg.svd(a.T @ b)
    sign = np.ones(3)
    sign[-1] = np.linalg.det(u @ vt)
    rotation = u @ np.diag(sign) @ vt
    scale = (singular @ sign) / np.sum(a * a)
    translation = target_center - scale * (source_center @ rotation)
    errors = np.linalg.norm(scale * (source @ rotation) + translation - target, axis=1)
    rms = float(np.sqrt(np.mean(errors ** 2)))
    maximum = float(max(errors))
    if rms > 0.75 or maximum > 1.25:
        raise ValueError(f"Survey alignment residual too large: RMS {rms:.2f} m; max {maximum:.2f} m")
    matrix = np.eye(4)
    matrix[:3, :3] = rotation.T * scale
    matrix[:3, 3] = translation
    return matrix, {"scale": float(scale), "rmsMeters": rms, "maxMeters": maximum,
                    "controls": len(errors), "sourceToSite": matrix.tolist()}


def main():
    input_path, output_path = map(Path, sys.argv[sys.argv.index("--") + 1:])
    data = json.loads(input_path.read_text())
    bpy.ops.wm.read_factory_settings(use_empty=True)

    if data.get("model"):
        bpy.ops.import_scene.gltf(filepath=data["model"])
        if data.get("controls"):
            from mathutils import Matrix

            transform, report = load_alignment(data["controls"])
            # Imported glTF is converted to Blender Z-up by the importer.
            axes = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
            transform = axes @ Matrix(transform.tolist()) @ axes.inverted()
            for obj in list(bpy.context.scene.objects):
                if obj.parent is None:
                    obj.matrix_world = transform @ obj.matrix_world
            (output_path.parent / "alignment.json").write_text(json.dumps(report, indent=2) + "\n")
    elif all(volume.get("northCampus") for volume in data["volumes"]):
        sys.path.insert(0, str(Path(__file__).parent))
        from model_north_campus_blender import build_north_campus
        build_north_campus(data)
    elif any(volume.get("marshall") for volume in data["volumes"]):
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        from model_marshall_blender import build_marshall
        build_marshall(data)
    else:
        build_shell(data)
    if not any(obj.type == "MESH" for obj in bpy.context.scene.objects):
        raise ValueError("No mesh to export")
    bpy.ops.export_scene.gltf(filepath=str(output_path), export_format="GLB", export_yup=True,
                              export_cameras=False, export_lights=False, export_extras=True)


if __name__ == "__main__":
    main()
