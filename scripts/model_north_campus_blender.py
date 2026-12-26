"""Photo-fitted envelopes and detail for the surveyed Sixth and RIMAC volumes."""
import math
import bpy
from mathutils import Matrix, Vector
from mathutils.geometry import tessellate_polygon
from model_facade_parts import draw_part_primitives, facade_parts


def build_north_campus(data):
    palette = [
        ("Pale concrete", (0.72, 0.70, 0.64), 0.86, 0.0),
        ("Off-white panel", (0.79, 0.79, 0.76), 0.71, 0.0),
        ("Terracotta rainscreen", (0.52, 0.27, 0.17), 0.71, 0.0),
        ("Wood-look rainscreen", (0.69, 0.43, 0.26), 0.62, 0.0),
        ("Shadow grey panel", (0.29, 0.30, 0.30), 0.74, 0.0),
        ("Blue-green architectural glass", (0.20, 0.37, 0.43), 0.17, 0.6),
        ("Aluminum frames", (0.51, 0.59, 0.58), 0.37, 0.52),
        ("White roofing membrane", (0.74, 0.76, 0.76), 0.88, 0.0),
        ("Standing seam steel", (0.42, 0.53, 0.58), 0.54, 0.40),
        ("Solar modules", (0.045, 0.079, 0.13), 0.29, 0.49),
        ("Dark mechanical louver", (0.12, 0.16, 0.17), 0.56, 0.35),
        ("UC San Diego navy", (0.018, 0.038, 0.085), 0.64, 0.0),
        ("UC San Diego gold", (0.89, 0.51, 0.055), 0.47, 0.1),
        ("Ballasted roof", (0.63, 0.61, 0.55), 0.95, 0.0),
        ("Charcoal block", (0.22, 0.22, 0.23), 0.9, 0.0),
        ("Cream stucco", (0.80, 0.77, 0.69), 0.86, 0.0),
        ("Teal steel", (0.05, 0.45, 0.49), 0.5, 0.35),
        ("Oxblood stucco", (0.44, 0.12, 0.09), 0.8, 0.0),
        ("Timber louver", (0.62, 0.40, 0.22), 0.65, 0.0),
        ("Slate standing seam", (0.25, 0.29, 0.33), 0.5, 0.4),
        ("Split-face light", (0.64, 0.62, 0.59), 0.9, 0.0),
        ("Split-face dark", (0.43, 0.41, 0.41), 0.9, 0.0),
        ("White rail", (0.9, 0.91, 0.9), 0.4, 0.3),
        ("Slate seam strip", (0.27, 0.31, 0.35), 0.59, 0.36),
    ]
    materials = []
    for name, color, roughness, metal in palette:
        material = bpy.data.materials.new(name)
        material.use_nodes = True
        shader = material.node_tree.nodes.get("Principled BSDF")
        shader.inputs["Base Color"].default_value = (*color, 1)
        shader.inputs["Roughness"].default_value = roughness
        shader.inputs["Metallic"].default_value = metal
        materials.append(material)

    def bxyz(point):
        x, y, z = point
        return (x, -z, y)

    def point_in(px, pz, poly):
        hit = False
        j = len(poly) - 1
        for k in range(len(poly)):
            xi, zi = poly[k]
            xj, zj = poly[j]
            if (zi > pz) != (zj > pz) and px < (xj - xi) * (pz - zi) / (zj - zi) + xi:
                hit = not hit
            j = k
        return hit

    def ring_distance(px, pz, poly):
        best = 1e9
        for k in range(len(poly)):
            ax, az = poly[k]
            bx, bz = poly[(k + 1) % len(poly)]
            vx, vz = bx - ax, bz - az
            denom = vx * vx + vz * vz or 1
            t = max(0, min(1, ((px - ax) * vx + (pz - az) * vz) / denom))
            best = min(best, math.hypot(px - ax - t * vx, pz - az - t * vz))
        return best

    for volume in data["volumes"]:
        ring = volume["ring"]
        kind = volume["kind"]
        site = volume["northCampus"]
        arena = kind == "arena"
        annex = kind == "annex"
        lecture = kind == "lecture"
        high = kind == "tower"
        academic = site == "sixth_academic"
        grade, surveyed_top = volume["floorBase"], volume["top"]
        roof = surveyed_top - 4.25 if arena else surveyed_top - 1.05 if lecture else surveyed_top
        rows = max(1, volume["floors"])
        floor = (roof - grade) / rows
        batches = {}
        active_source = volume.get("source")

        def mesh_batch(source):
            return batches.setdefault(source, ([], [], []))

        def face(points, mat):
            vertices, faces, slots = mesh_batch(active_source)
            faces.append(tuple(range(len(vertices), len(vertices) + len(points))))
            slots.append(mat)
            vertices.extend(map(bxyz, points))

        def cap(points, y, mat):
            poly = [Vector((x, -z, 0)) for x, z in reversed(points)]
            for triangle in tessellate_polygon([poly]):
                a, b, c = (poly[i] for i in triangle)
                loop = (a, b, c)
                if (b - a).cross(c - a).z < 0:
                    loop = tuple(reversed(loop))
                face([(v.x, y, -v.y) for v in loop], mat)

        def box(x0, x1, y0, y1, z0, z1, mat):
            a, b, c, d = (x0,y0,z0), (x1,y0,z0), (x1,y0,z1), (x0,y0,z1)
            e, f, g, h = (x0,y1,z0), (x1,y1,z0), (x1,y1,z1), (x0,y1,z1)
            for loop in [(a,e,f,b), (b,f,g,c), (c,g,h,d), (d,h,e,a), (e,h,g,f), (a,b,c,d)]:
                face(loop, mat)

        def beam(a, b, width, mat):
            base, end = Vector(a), Vector(b)
            direction = (end - base).normalized()
            across = direction.cross(Vector((0, 1, 0)))
            if across.length < 0.01:
                across = Vector((0, 0, 1))
            across.normalize()
            up = direction.cross(across)
            corners = [base + (across * sx + up * sy) * width / 2
                       for sx, sy in [(-1,-1), (1,-1), (1,1), (-1,1)]]
            span = end - base
            for j, c in enumerate(corners):
                d = corners[(j + 1) % 4]
                face([c, d, d + span, c + span], mat)
            face(list(reversed(corners)), mat)
            face([c + span for c in corners], mat)

        def cylinder(x, z, low, top, radius, mat, count=12):
            circle = [(x + math.cos(i * math.tau / count) * radius,
                       z + math.sin(i * math.tau / count) * radius) for i in range(count)]
            for i, (ax, az) in enumerate(circle):
                bx, bz = circle[(i + 1) % count]
                face([(ax, low, az), (ax, top, az), (bx, top, bz), (bx, low, bz)], mat)
            cap(circle, top, mat)

        def inside(x, z):
            return sum((az > z) != (bz > z) and x < ax + (bx-ax) * (z-az) / (bz-az)
                       for (ax, az), (bx, bz) in zip(ring, ring[1:] + ring[:1])) % 2 == 1

        def title(label, center, tangent, normal, size, mat):
            font = bpy.data.curves.new(label, "FONT")
            font.body = label
            font.align_x = "CENTER"
            font.align_y = "CENTER"
            font.size = size
            font.extrude = 0.003
            obj = bpy.data.objects.new(label, font)
            obj.location = bxyz(center)
            obj.rotation_euler = Matrix((bxyz(tangent), (0, 0, 1), bxyz(normal))).transposed().to_euler()
            bpy.context.scene.collection.objects.link(obj)
            font.materials.append(materials[mat])
            bpy.context.view_layer.objects.active = obj
            obj.select_set(True)
            bpy.ops.object.convert(target="MESH")
            obj.select_set(False)

        cap(ring, roof, 13 if arena else 19 if lecture else 7)
        doors = {}
        for entry in volume["entrances"]:
            def project(i):
                x, z = ring[i]
                nx, nz = ring[(i + 1) % len(ring)]
                edge = math.hypot(nx-x, nz-z)
                t = max(0, min(edge, ((entry["x"]-x)*(nx-x) + (entry["z"]-z)*(nz-z)) / edge))
                return math.hypot(entry["x"] - x - (nx-x)*t/edge, entry["z"] - z - (nz-z)*t/edge), t
            edge = min(range(len(ring)), key=lambda i: project(i)[0])
            doors[edge] = (entry, project(edge)[1])

        for i, (x, z) in enumerate(ring):
            compiled = volume["edges"][i] if "edges" in volume else None
            if compiled:
                active_source = compiled["source"]
            nx, nz = ring[(i + 1) % len(ring)]
            length = math.hypot(nx - x, nz - z)
            dx, dz = (nx - x) / length, (nz - z) / length

            def pt(u, y, outward=0):
                return (x + dx * u + dz * outward, y, z + dz * u - dx * outward)

            def panel(start, end, low, top, mat, outward=0):
                if end > start and top > low:
                    face([pt(start, low, outward), pt(start, top, outward),
                          pt(end, top, outward), pt(end, low, outward)], mat)

            if compiled:
                for run in compiled["groundRuns"]:
                    start, end, low = run["from"], run["to"], run["grade"]
                    panel(start, end, volume["groundBottom"], low, 14)
                    levels = max(1, round((grade - low) / floor))
                    facade_parts(panel, beam, face, pt, compiled["facade"], end - start, low, grade, levels, i,
                                 pitch=compiled.get("bayMeters"), start=start, extension=True)
            if i not in doors and not high:
                panel(0, length, volume["bottom"], grade, 0)
            if not compiled and high and volume.get("supports"):
                # Tower faces beyond the low-rise base continue to the ground.
                def held(px, pz):
                    # Overhangs above entrances stay open as covered porches.
                    if any(math.hypot(px - ox, pz - oz) < 7 for ox, oz in volume.get("porches", [])):
                        return True
                    for sring in volume["supports"]:
                        if point_in(px, pz, sring) or ring_distance(px, pz, sring) < 0.7:
                            return True
                    return False
                step = 0.5
                count = max(1, int(length / step))
                runs, start = [], None
                for k in range(count):
                    u = (k + .5) * length / count
                    free = not held(x + dx * u, z + dz * u)
                    if free and start is None:
                        start = k * length / count
                    if not free and start is not None:
                        runs.append((start, k * length / count))
                        start = None
                if start is not None:
                    runs.append((start, length))
                ring_ground = volume["ringGround"]
                def terrain(u):
                    return ring_ground[i] + (ring_ground[(i + 1) % len(ring)] - ring_ground[i]) * u / length
                for u0, u1 in runs:
                    if u1 - u0 < 0.4:
                        continue
                    # Photo-fitted (Sixth photos): the tower facade continues to
                    # grade with the same window rhythm and a glazed ground floor
                    # under a louvre band.
                    base = max(terrain(u0), terrain(u1)) + 0.05
                    panel(u0, u1, volume["groundBottom"], base, 14)
                    levels = max(1, round((grade - base) / floor))
                    step_h = (grade - base) / levels
                    bays_l = max(1, round((u1 - u0) / 2.6))
                    pitch_l = (u1 - u0) / bays_l
                    door_bay = bays_l // 2 if (u1 - u0) > 10 else -1
                    for level in range(levels):
                        low_l = base + step_h * level
                        top_l = low_l + step_h
                        shop = level == 0
                        for bay in range(bays_l):
                            a0 = u0 + pitch_l * bay
                            b0 = a0 + pitch_l
                            if shop:
                                head_l = top_l - 0.95
                                panel(a0, b0, head_l, top_l, 14)
                                panel(a0, a0 + .22, low_l, head_l, 1)
                                panel(b0 - .22, b0, low_l, head_l, 1)
                                panel(a0 + .22, b0 - .22, low_l + .1, head_l, 5, -.2)
                                for m in range(1, 3):
                                    um = a0 + .22 + (pitch_l - .44) * m / 3
                                    panel(um - .025, um + .025, low_l + .1, head_l, 6, -.17)
                                panel(a0 + .22, b0 - .22, head_l - .05, head_l + .03, 6, -.17)
                                if bay == door_bay:
                                    panel(a0 + .5, b0 - .5, low_l + .1, low_l + 2.45, 6, -.22)
                                    panel(a0 + .56, b0 - .56, low_l + .16, low_l + 2.39, 5, -.24)
                                    panel(pitch_l / 2 + a0 - .03, pitch_l / 2 + a0 + .03, low_l + .16, low_l + 2.39, 6, -.26)
                            else:
                                win = pitch_l * (.34 + ((bay * 7 + level * 3 + i) % 3) * .05)
                                sill = low_l + step_h * .29
                                head_w = top_l - step_h * .24
                                left_w = a0 + (pitch_l - win) * (.36 if (bay + level) % 2 else .63)
                                right_w = left_w + win
                                color = 4 if (bay + i) % 7 in (2, 3) else 1
                                panel(a0, b0, low_l, sill, color)
                                panel(a0, b0, head_w, top_l, color)
                                panel(a0, left_w, sill, head_w, color)
                                panel(right_w, b0, sill, head_w, color)
                                panel(left_w, right_w, sill, head_w, 5, -.16)
                                for uu, flip in [(left_w, False), (right_w, True)]:
                                    reveal = [pt(uu, sill), pt(uu, sill, -.16), pt(uu, head_w, -.16), pt(uu, head_w)]
                                    face(list(reversed(reveal)) if flip else reveal, 4)
                                panel(left_w, right_w, sill - .03, sill + .03, 6, .025)
                                panel(left_w, right_w, head_w - .03, head_w + .03, 6, .025)
                        if level > 0:
                            beam(pt(u0, low_l - .06, .08), pt(u1, low_l - .06, .08), .18, 1)
                    beam(pt(u0, grade - .06, .1), pt(u1, grade - .06, .1), .22, 1)
            parapet = volume.get("roof", {}).get("parapetMeters", .21)
            if parapet and (not arena or length > 4):
                beam(pt(0, roof + parapet, -0.09), pt(length, roof + parapet, -0.09), 0.15, 6)
                panel(0, length, roof - 0.14, roof + parapet, 1, -0.05)

            door_span = None
            if i in doors or compiled and "entrance" in compiled:
                entrance = compiled.get("entrance") if compiled else None
                entry, u = (entrance, entrance["u"]) if entrance else doors[i]
                low = max(volume["bottom"], entry["ground"] - 0.03)
                # Lobbies below the first-floor datum become full-height glazing
                # so the door reaches the interior floor instead of floating.
                head = min(roof - 0.32, max(low + (4.6 if arena else 3.18), grade + 2.7))
                half = min((3.8 if "north" in entry["name"] else 4.8) if arena else 2.3, u - 0.07, length - u - 0.07)
                left, right = u - half, u + half
                if entrance:
                    left, right, low, head = (entrance[k] for k in ("left", "right", "low", "head"))
                    half = (right - left) / 2
                flank = 20 if arena else 3 if lecture else 17 if annex else 0
                flows = not (arena or annex or lecture)
                if not flows:
                    panel(0, left, low, head, flank)
                    panel(right, length, low, head, flank)
                # The lobby may descend below the facade datum. Continue the
                # foundation on both sides up to the start of the facade bays.
                flank_top = grade if entrance else low
                panel(0, left, volume["bottom"], flank_top, 0)
                panel(right, length, volume["bottom"], flank_top, 0)
                panel(left, right, volume["bottom"], low, 0)
                panel(left, right, low, head, 5, -0.30)
                if entrance:
                    face([pt(left, low), pt(left, head), pt(left, head, -.30), pt(left, low, -.30)], 4)
                    face([pt(right, low, -.30), pt(right, head, -.30), pt(right, head), pt(right, low)], 4)
                for pos in range(7):
                    t = left + (right-left) * pos / 6
                    panel(t-0.035, t+0.035, low, head, 6, -0.24)
                for height in [low + 0.09, low + 2.10, head - 0.04]:
                    panel(left, right, height-0.032, height+0.032, 6, -0.23)
                for t in [u - 0.13, u + 0.13]:
                    panel(t-0.018, t+0.018, low+0.92, low+1.26, 6, -0.16)
                beam(pt(left, low+0.02, -0.29), pt(right, low+0.02, -0.29), 0.12, 6)
                if entrance and "landing" in entrance:
                    landing = entrance["landing"]
                    a, b, edge, y0, y1 = (landing[key] for key in ("left", "right", "depth", "low", "top"))
                    # Winding faces up on the deck and out on the sides.
                    face([pt(a, y1), pt(b, y1), pt(b, y1, edge), pt(a, y1, edge)], 0)
                    panel(a, b, y0, y1, 0, edge)
                    face([pt(a, y0), pt(a, y1), pt(a, y1, edge), pt(a, y0, edge)], 0)
                    face([pt(b, y0, edge), pt(b, y1, edge), pt(b, y1), pt(b, y0)], 0)
                # Navy fascia, white columns and an exposed cross-braced soffit.
                # A spec canopy part replaces this built-in canopy (drawn with the parts below).
                canopy_part = entrance.get("canopyPart") if entrance else None
                offset = canopy_part or (entrance["canopy"] if entrance else 1.2)
                signed_arena = arena and "public" in entry["name"]
                fascia_top = head + (0.68 if signed_arena else 0.43)
                if not canopy_part:
                    panel(left, right, head + 0.04, fascia_top, 11 if signed_arena else 16 if arena else 4, offset)
                    for a, b in [(pt(left, head+.04), pt(left, head+.04, offset)),
                                 (pt(right, head+.04), pt(right, head+.04, offset))]:
                        beam(a, b, 0.12, 6)
                    face([pt(left, head+.41), pt(left, head+.41, offset),
                          pt(right, head+.41, offset), pt(right, head+.41)], 8)
                    for ratio in (0.16, 0.37, 0.63, 0.84):
                        t = left+(right-left)*ratio
                        beam(pt(t, head+0.94, 0.02), pt(t, head+0.4, offset), 0.027, 6)
                        beam(pt(t, head+0.05, 0.02), pt(min(right,t+0.55), head+0.05, offset), 0.052, 8)
                if arena:
                    for t in (left + .29, right - .29):
                        sx, _, sz = pt(t, low, .93)
                        cylinder(sx, sz, low, head+.04, .19, 1)
                if signed_arena:
                    # The university's entry photograph shows two wordmarks on
                    # the canopy itself. Keep the signs attached to that fascia.
                    label_size = min(.44, (right-left) / 17)
                    for label, anchor, mat in [
                        ("LIONTREE ARENA", .68, 22), ("UC San Diego", .21, 12),
                    ]:
                        title(label, pt(left+(right-left)*anchor, head+.34, offset+.02),
                              (-dx,0,-dz), (dz,0,-dx), label_size, mat)
                if half > 1.1 and not arena and not annex:
                    # Face lettering follows the same surveyed entry plane.
                    label = entry["name"].split(" lobby")[0].upper() if " lobby" in entry["name"] else \
                        "ARTS & HUMANITIES" if academic else entry["name"].upper()
                    title(label, pt(u, head+.24, offset+.02), (-dx,0,-dz), (dz,0,-dx),
                          min(.34, 3.2*half/len(label)), 1)
                if not flows:
                    panel(0, length, head, roof, 15 if arena else 3 if lecture else 17 if annex else 0)
                    continue
                # Residential lobbies keep the regular window rhythm on both sides
                # of the door; only the bays that overlap the opening are omitted.
                door_span = (left, right, head)

            if compiled:
                facade_parts(panel, beam, face, pt, compiled["facade"], length, grade, roof, rows, i,
                             pitch=compiled.get("bayMeters"), door=compiled.get("entrance"))
                continue

            if arena:
                # Photo-fitted: charcoal block base, alternating pale/dark
                # split-face courses, cream stucco upper storey, teal eyebrow
                # canopies and white railings on the field-facing terraces.
                base_top = grade + 2.6
                band_top = roof - 2.1
                panel(0, length, volume["bottom"], base_top, 14)
                panel(0, length, base_top, band_top, 20, .012)
                for course in range(math.ceil((band_top - base_top) / .64)):
                    start = base_top + course * .64 + .32
                    panel(0, length, start, min(band_top, start + .32), 21, .02)
                panel(0, length, band_top, roof, 15, .012)
                if length > 7 and dx < -.4:
                    for bay in range(1, int(length // 1.95)):
                        center = bay * length / int(length // 1.95)
                        panel(center-.63, center+.63, grade+3.07, min(roof,grade+5.45), 5, .032)
                        panel(center-.019, center+.019, grade+3.06, min(roof,grade+5.47), 6, .045)
                    beam(pt(0, grade+5.75, .5), pt(length, grade+5.75, .5), .3, 16)
                    out0, out1 = .05, 1.35
                    for a0, b0, c0, d0 in [(0, length, grade+2.62, grade+2.86)]:
                        top_face = [pt(a0,d0,out0), pt(b0,d0,out0), pt(b0,d0,out1), pt(a0,d0,out1)]
                        face(top_face, 20)
                        face([pt(a0,c0,out1), pt(b0,c0,out1), pt(b0,d0,out1), pt(a0,d0,out1)], 20)
                    for post in range(int(length // 1.9) + 1):
                        t = min(length, post * 1.9)
                        beam(pt(t, grade+2.86, out1-.05), pt(t, grade+3.92, out1-.05), .06, 22)
                    for height in (3.92, 3.45, 3.0):
                        beam(pt(0, grade+height, out1-.05), pt(length, grade+height, out1-.05), .06 if height > 3.9 else .03, 22)
                continue

            if length < 1.9:
                panel(0, length, grade, roof, 1)
                continue
            bays = max(1, round(length / (2.05 if high else 2.65)))
            pitch = length / bays
            end_cap = high and length < 33
            if annex and length > 20:
                # Photo-fitted: horizontal timber slats over the glass and red
                # stucco, plus a white inclined stair box at the colour change.
                y = grade + .7
                while y < roof - .35:
                    beam(pt(0, y, .34), pt(length, y, .34), .06, 18)
                    y += .56
                for t in range(0, int(length) + 1, 4):
                    beam(pt(t, grade + .5, .31), pt(t, roof - .3, .31), .08, 6)
                split = .45 * length
                beam(pt(split, grade + .3, .85), pt(min(length, split + 8.5), grade + (roof - grade) * .72, .85), 1.25, 1)
            for row in range(rows):
                low = grade + row * floor
                top = low + floor
                mat = 0 if annex else 1 if high or academic else 1 if kind == "podium" else 3 if lecture else 4
                for bay in range(bays):
                    a, b = pitch * bay, pitch * (bay+1)
                    if door_span and low < door_span[2] - .3 and b > door_span[0] and a < door_span[1]:
                        panel(a, min(b, door_span[0]), low, door_span[2], mat)
                        panel(max(a, door_span[1]), b, low, door_span[2], mat)
                        panel(a, b, door_span[2], top, mat)
                        continue
                    pattern = (bay*7 + i*11 + row*3) % 13
                    color = 4 if not high and not academic and not lecture and pattern in (1,8) else mat
                    if kind == "podium" and not academic and row == 0:
                        color = 3
                    if high:
                        # Photo-fitted: white/grey wall planes with grouped dark
                        # inset panels; wood-look panels on the end caps.
                        color = 4 if bay % 7 in (2, 3) and 0 < row < rows - 1 else 1
                        if end_cap:
                            color = 1 if bay in (0,bays-1) else 3
                    if academic and not high:
                        # Photo-fitted (Sixth render/photos): pale walls with groups of wood-look panels.
                        color = 3 if (bay + i) % 6 in (2, 3) and row > 0 else 1
                    curtain = annex and length > 20 and (a + b) / 2 < .45 * length
                    if annex and length > 20 and not curtain:
                        color = 17
                    tall_glass = academic and (end_cap or row == 0) or lecture or curtain or (not high and row == 0 and length > 5)
                    win = pitch * (.78 if tall_glass else .55 if end_cap else (.34 + pattern % 3 * .05))
                    sill, head = low + floor * (.14 if tall_glass else .29), top - floor * (.16 if tall_glass else .24)
                    if academic and not tall_glass:
                        win, sill, head = pitch * .3, low + floor * .17, top - floor * .12
                    left = a + (pitch-win) * (.36 if pattern % 2 else .63)
                    right = left + win
                    panel(a, b, low, sill, color)
                    panel(a, b, head, top, color)
                    panel(a, left, sill, head, color)
                    panel(right, b, sill, head, color)
                    panel(left, right, sill, head, 5, -.16)
                    for u, flip in [(left, False), (right, True)]:
                        reveal = [pt(u,sill), pt(u,sill,-.16), pt(u,head,-.16), pt(u,head)]
                        face(list(reversed(reveal)) if flip else reveal, 4)
                    panel(left, right, sill-.035, sill+.035, 6, .025)
                    panel(left, right, head-.027, head+.027, 6, .025)
                    panel(left-.015, left+.03, sill, head, 6, .025)
                    panel(right-.03, right+.015, sill, head, 6, .025)
                    if tall_glass:
                        mid = (left+right)/2
                        panel(mid-.025, mid+.025, sill, head, 6, -.13)
                    if high and (end_cap or bay % 14 == 7) and row > 0:
                        out = .36 if end_cap else .56
                        beam(pt(a, low+.12, out), pt(b, low+.12, out), .12, 1)
                        beam(pt(a, low+1.04, out), pt(b, low+1.04, out), .04, 6)
                        beam(pt((a+b)/2, low+.12, out), pt((a+b)/2, low+1.04, out), .035, 6)
                # Concrete floor noses alternate with the metal panel bands.
                if (high or academic) and length > 6:
                    beam(pt(0,top-.11,.15),pt(length,top-.11,.15),.22,1)
                if (academic or not high or end_cap) and length > 2:
                    beam(pt(0, top-.08,.06), pt(length, top-.08,.06), .13, 1)

        # Shared facade parts, batched by their spec source so a pick finds the part entry.
        for item in volume.get("partPrimitives", []):
            active_source = item["source"]
            draw_part_primitives(face, beam, cylinder, item)
        active_source = volume.get("source")
        equipment = volume["photoFeatures"]
        for member in equipment:
            if member["kind"] != "equipment" or len(member["points"]) < 3:
                continue
            xs, zs = zip(*member["points"])
            x0,x1,z0,z1 = min(xs),max(xs),min(zs),max(zs)
            if not inside((x0+x1)/2, (z0+z1)/2):
                continue
            if "solar" in member["name"]:
                for row in range(max(1, int((z1-z0)/1.7))):
                    zz = z0 + row*1.7
                    for col in range(max(1, int((x1-x0)/1.25))):
                        xx = x0 + col*1.25
                        if all(inside(x,z) for x in (xx,xx+1.18) for z in (zz,zz+1.22)):
                            face([(xx,roof+.18,zz), (xx,roof+.46,zz+1.22),
                                  (xx+1.18,roof+.46,zz+1.22), (xx+1.18,roof+.18,zz)], 9)
                            beam((xx,roof+.46,zz+1.22),(xx+1.18,roof+.46,zz+1.22),.028,6)
            else:
                for j in range(max(1, int((x1-x0)/2.8))):
                    cx = x0 + (j+.5) * (x1-x0) / max(1, int((x1-x0)/2.8))
                    cz = (z0+z1)/2
                    if all(inside(cx+sx, cz+sz) for sx in (-.78,.78) for sz in (-.68,.68)):
                        box(cx-.78,cx+.78,roof+.05,roof+.84,cz-.68,cz+.68,8)
                        cylinder(cx,cz,roof+.84,roof+.91,.41,10)
                        for louver in range(6):
                            beam((cx-.68,roof+.21+louver*.09,cz+.689),
                                 (cx+.68,roof+.21+louver*.09,cz+.689),.022,10)

        if arena:
            # The aerial shows tan ballasted low roofs with one bright white
            # fitness-hall membrane. Only the traced vents are modeled.
            fitness = next(f["points"] for f in equipment if f["name"] == "fitness roof")
            cap(fitness, roof + .03, 7)
            for (x, z), (nx, nz) in zip(fitness, fitness[1:] + fitness[:1]):
                length = math.hypot(nx - x, nz - z)
                if length > .1:
                    beam((x, roof + .22, z), (nx, roof + .22, nz), .22, 1)
            # Two traced roof planes rise to the white central spine. The
            # photographed silver standing-seam roofs are hipped.
            outline = next(f["points"] for f in equipment if f["name"] == "arena roof perimeter")
            spine = next(f["points"] for f in equipment if f["name"] == "white raised roof spine")
            for left, right in [(outline[0], outline[-1]), (outline[3], outline[4])]:
                a, b = sorted((left, right), key=lambda p: p[1])
                take_west = (a[0]+b[0])/2 < sum(p[0] for p in spine)/4
                c, d = (spine[0], spine[-1]) if take_west else (spine[1], spine[2])
                c, d = sorted((c, d), key=lambda p: p[1])
                run = abs((c[0]+d[0])/2 - (a[0]+b[0])/2)
                span = math.hypot(d[0]-c[0], d[1]-c[1])
                k = min(.46, run / max(span, 1))
                c2 = (c[0] + (d[0]-c[0])*k, c[1] + (d[1]-c[1])*k)
                d2 = (d[0] + (c[0]-d[0])*k, d[1] + (c[1]-d[1])*k)
                low_y = roof + .23
                def up(point, y=None):
                    return (point[0], surveyed_top if y is None else y, point[1])
                def loft(t, u):
                    ax, az = (a[j]*(1-t)+b[j]*t for j in (0,1))
                    bx, bz = (c2[j]*(1-t)+d2[j]*t for j in (0,1))
                    return (ax*(1-u)+bx*u, low_y+(surveyed_top-low_y)*u, az*(1-u)+bz*u)
                def upward(corners):
                    n = (Vector(corners[1])-Vector(corners[0])).cross(Vector(corners[2])-Vector(corners[0]))
                    return list(reversed(corners)) if n.y < 0 else corners
                def seam(p, q, width=.034):
                    # Keep the complete standing seam above the sloping skin,
                    # including its underside, so the two surfaces never fight.
                    lift = Vector((0, .052, 0))
                    beam(Vector(p) + lift, Vector(q) + lift, width, 8)
                # Inset seams tile the roof skin itself. Sub-pixel raised
                # strips produced isolated white glints in aerial views.
                seam_t = .13 / max(math.hypot(b[0]-a[0], b[1]-a[1]), 1)
                for j in range(28):
                    t0, t1 = j/28, (j+1)/28
                    center = t0 + seam_t
                    face(upward([loft(t0,0), loft(center,0), loft(center,1), loft(t0,1)]), 23)
                    face(upward([loft(center,0), loft(t1,0), loft(t1,1), loft(center,1)]), 19)
                face(upward([up(a, low_y), up(c, low_y), up(c2)]), 19)
                face(upward([up(b, low_y), up(d, low_y), up(d2)]), 19)
                for end, apex in ((a, c2), (b, d2)):
                    seam(up(end, low_y), up(apex), .05)
            cap(spine, surveyed_top, 7)
            for (x,z),(nx,nz) in zip(spine, spine[1:]+spine[:1]):
                face([(x,roof,z),(x,surveyed_top,z),(nx,surveyed_top,nz),(nx,roof,nz)],1)
        elif lecture:
            roof_points = next(f["points"] for f in equipment if f["name"] == "curved standing-seam roof")
            # The auditorium's curved western seam rises toward the north.
            def cover(t, u):
                a,b,c,d = roof_points
                left = (a[0]*(1-t)+d[0]*t-1.4*math.sin(math.pi*t), a[1]*(1-t)+d[1]*t)
                right = (b[0]*(1-t)+c[0]*t,b[1]*(1-t)+c[1]*t)
                return (left[0]*(1-u)+right[0]*u, roof+.11+(1-t)*1.04, left[1]*(1-u)+right[1]*u)
            for j in range(16):
                a,b = j/16,(j+1)/16
                face([cover(a,0),cover(b,0),cover(b,1),cover(a,1)],19)
                beam(cover(a,0),cover(a,1),.034,6)

        for source, (vertices, faces, slots) in batches.items():
            if source and "/parts/" in source:
                # Shared facade parts: <volume>_part_<k> or <volume>_edge_<i>_part_<k>.
                tail = source.split("#volumes/", 1)[1].split("/", 1)[1]
                name = volume["id"] + "_" + tail.replace("edges/", "edge_").replace("parts/", "part_").replace("/", "_")
            else:
                name = volume["id"] + ("_edge_" + source.rsplit("/", 1)[1] if source and "/edges/" in source else "")
            mesh = bpy.data.meshes.new(name)
            mesh.from_pydata(vertices, [], faces)
            mesh.update()
            for material in materials:
                mesh.materials.append(material)
            for polygon, material in zip(mesh.polygons, slots):
                polygon.material_index = material
            obj = bpy.data.objects.new(name, mesh)
            if source:
                obj["source"] = source
            bpy.context.scene.collection.objects.link(obj)
