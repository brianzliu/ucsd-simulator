#!/usr/bin/env python3
"""Lays the Triton Transit campus loops on the simulator's own roads.

Input is the published timetable feed (gtfs.zip, linked from transportation.ucsd.edu/campus/shuttles/gtfs.html),
unpacked into a folder. Each route shape is matched to the centrelines in src/world/roadAlignments.json, moved into
the lane beside the kerb, and rounded, so buses follow the drawn streets instead of the feed's coarse line.

    python3 scripts/build_bus_routes.py <gtfs-folder>
"""
import csv, json, math, sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FEED = Path(sys.argv[1])
LOOPS = {"1040": ("inside", "Inside Loop"), "1030": ("outside", "Outside Loop")}
STEP, REACH = 4.0, 24.0
SHORT = {
    "UCSD Central Campus Trolley": "Central Campus Trolley", "Gilman Dr & Pepper Canyon Dr (North)": "Pepper Canyon Dr",
    "Gilman Transit Center (North)": "Gilman Transit Center", "Gilman Transit Center (South)": "Gilman Transit Center",
    "Gilman Dr & Mandeville Ln (North)": "Mandeville Lane", "Gilman Dr & Mandeville Ln (South)": "Mandeville Lane",
    "Eighth College / Theatre District (North)": "Eighth College & Theatre District",
    "Eighth College / Theatre District (South)": "Eighth College & Theatre District",
    "Eleanor Roosevelt / Marshall Colleges (East)": "Marshall College", "Eleanor Roosevelt / Marshall Colleges (West)": "Marshall College",
    "Eleanor Roosevelt / Seventh Colleges (East)": "Eleanor Roosevelt College", "Eleanor Roosevelt / Seventh Colleges (West)": "Eleanor Roosevelt College",
    "RIMAC / Hopkins Parking Structure (West)": "RIMAC", "RIMAC / Hopkins Parking Structure (East)": "RIMAC",
    "Franklin Antonio / Atkinson Halls (South)": "Atkinson Hall", "Franklin Antonio / Atkinson Halls (North)": "Atkinson Hall",
}


def rows(name):
    with open(FEED / name, newline="") as f:
        return list(csv.DictReader(f))


def world(lat, lon):
    return (float(lon) + 117.23765) * 93480, -(float(lat) - 32.88116) * 110900


def resample(points, step):
    out, carry = [points[0]], 0.0
    for a, b in zip(points, points[1:]):
        length = math.dist(a, b)
        d = step - carry
        while d <= length:
            t = d / length
            out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
            d += step
        carry = (carry + length) % step
    return out


def heading(points, i, reach=2):
    n = len(points)
    a, b = points[(i - reach) % n], points[(i + reach) % n]
    length = math.dist(a, b) or 1
    return (b[0] - a[0]) / length, (b[1] - a[1]) / length


def smooth(points, sigma):
    k = int(sigma * 3)
    weight = [math.exp(-(j * j) / (2 * sigma * sigma)) for j in range(-k, k + 1)]
    total, n = sum(weight), len(points)
    return [tuple(sum(w * points[(i + j - k) % n][c] for j, w in enumerate(weight)) / total for c in (0, 1)) for i in range(n)]


roads = json.loads((ROOT / "src/world/roadAlignments.json").read_text())["roads"]
segments = defaultdict(list)
for road_id, road in roads.items():
    p = list(zip(road["points"][::2], road["points"][1::2]))
    for a, b in zip(p, p[1:]):
        if a == b: continue
        segments[road_id].append((a, b, math.dist(a, b)))


# Width of the cycle track on the left of the mapped line, as in src/world/scooterLanes/paths.ts.
TRACKS = {"osm_hopkins_drive_225072239": 3.4}


def lane(road_id, way):
    """Metres to the driver's right of the mapped line."""
    road = roads[road_id]
    half = road["width"] / 2
    if road_id in TRACKS:
        middle = TRACKS[road_id] / 2
        return middle * way + (half - middle) / 2
    if road.get("oneWay"):
        return 0 if road.get("lanes", 1) < 2 else half / 2
    return max(1.8, min(2.6, half * 0.42))


def candidates(point, dirx, dirz):
    found = [(1.6 * REACH / 5, None, point)]
    for road_id, segs in segments.items():
        best = None
        for a, b, length in segs:
            if min(abs(a[0] - point[0]), abs(b[0] - point[0])) > 60 + length: continue
            ux, uz = (b[0] - a[0]) / length, (b[1] - a[1]) / length
            cos = ux * dirx + uz * dirz
            if (cos if roads[road_id].get("oneWay") else abs(cos)) < 0.6: continue
            t = max(0, min(length, (point[0] - a[0]) * ux + (point[1] - a[1]) * uz))
            q = a[0] + ux * t, a[1] + uz * t
            d = math.dist(q, point)
            if d < REACH and (best is None or d < best[0]):
                s, off = (1 if cos > 0 else -1), lane(road_id, 1 if cos > 0 else -1)
                best = d, (q[0] - uz * s * off, q[1] + ux * s * off)
        if best: found.append((best[0] / 5, road_id, best[1]))
    return found


def match(points):
    table = [candidates(p, *heading(points, i)) for i, p in enumerate(points)]
    cost, back = [c[0] for c in table[0]], []
    for prev, row in zip(table, table[1:]):
        step, links = [], []
        for c, road, at in row:
            best = min(range(len(prev)), key=lambda k: cost[k] + (0 if prev[k][1] == road else 2.5) + abs(math.dist(prev[k][2], at) - STEP) / 4)
            links.append(best)
            step.append(c + cost[best] + (0 if prev[best][1] == road else 2.5) + abs(math.dist(prev[best][2], at) - STEP) / 4)
        cost, back = step, back + [links]
    k = min(range(len(cost)), key=cost.__getitem__)
    picks = [k]
    for links in reversed(back):
        k = links[k]
        picks.append(k)
    return [table[i][k] for i, k in enumerate(reversed(picks))]


stops = {r["stop_id"]: r for r in rows("stops.txt")}
shapes, times = defaultdict(list), defaultdict(list)
for r in rows("shapes.txt"): shapes[r["shape_id"]].append((int(r["shape_pt_sequence"]), *world(r["shape_pt_lat"], r["shape_pt_lon"])))
for r in rows("stop_times.txt"): times[r["trip_id"]].append(r)
result = []
for route_id, (loop_id, name) in LOOPS.items():
    trip = next(r for r in rows("trips.txt") if r["route_id"] == route_id)
    line = resample([(x, z) for _, x, z in sorted(shapes[trip["shape_id"]])], STEP)
    if math.dist(line[0], line[-1]) < STEP: line.pop()
    picked = match(line)
    off = [i for i, p in enumerate(picked) if p[1] is None]
    print(name, len(line) * STEP, "m;", len(off) * STEP, "m keep the feed's own line:",
          [tuple(round(v) for v in line[i]) for i in off[::6]])
    path = smooth([p[2] for p in picked], 2.2)
    path = resample(path + [path[0]], 3.0)
    path = smooth(path[:-1], 1.2)
    # Turns no tighter than a bus can take show up here.
    bends = []
    for i in range(len(path)):
        a, b = heading(path, i - 2), heading(path, i + 2)
        turn = abs(math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]))
        if turn > 1.0: bends.append(tuple(round(v) for v in path[i]))
    print("  tight:", bends)
    along = [0.0]
    for a, b in zip(path, path[1:]): along.append(along[-1] + math.dist(a, b))
    total = along[-1] + math.dist(path[-1], path[0])
    listed, last = [], -1.0
    for stop in times[trip["trip_id"]][:-1]:
        s = stops[stop["stop_id"]]
        x, z = world(s["stop_lat"], s["stop_lon"])
        def score(i):
            h = heading(path, i)
            side = -(x - path[i][0]) * h[1] + (z - path[i][1]) * h[0]
            return math.dist(path[i], (x, z)) + (0 if side > 0 else 6)
        after = [i for i in range(len(path)) if along[i] > last]
        i = min(after, key=score) if listed else min(range(len(path)), key=score)
        # The first stop may sit just before the seam of the loop.
        if not listed and along[i] > total / 2: i = 0
        last = along[i] + 30
        label = SHORT.get(s["stop_name"], s["stop_name"].split(" (")[0])
        listed.append([label, round(along[i], 1), round(x, 1), round(z, 1)])
        print("  %-36s %7.0f  %5.1f m from the lane" % (label, along[i], math.dist(path[i], (x, z))))
    result.append({"id": loop_id, "name": name, "length": round(total, 1), "stops": listed,
                   "points": [v for p in path for v in (round(p[0], 1), round(p[1], 1))]})
(ROOT / "src/game/transit/busRoutes.json").write_text(json.dumps({
    "source": "Triton Transit GTFS feed (UC San Diego Transportation Services), matched to roadAlignments.json by scripts/build_bus_routes.py",
    "note": "points: x, z pairs in the kerb lane, a closed loop in driving order. stops: name, metres along, x, z of the pole.",
    "loops": result}, separators=(",", ":")))
