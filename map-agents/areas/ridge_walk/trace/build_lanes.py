#!/usr/bin/env python3
"""Writes src/world/scooterLanes/lanes.json: the scooter and bicycle lanes beside Ridge Walk.

    python3 map-agents/areas/ridge_walk/trace/build_lanes.py [path to basemap.json]

The middle and the width of each lane come from the "Bike Path" outlines of the campus basemap that
scripts/fetch_land_cover_sources.py saves (not committed). `REACHES` holds what only the aerial shows: the concrete
crossings, the zones of white bars and the ends. `beds` are the planted strips between walk and lane. All numbers are world metres, x east and z south.
"""
import json
import statistics
import sys
from pathlib import Path

from shapely.geometry import LineString, Polygon, box
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[4]
# The outline to measure, as a box; `walk` is the east edge of Ridge Walk beside it and `east` how far the crossings reach.
REACHES = [
    dict(id='marshall', name='Ridge Walk scooter lane, Marshall', find=(-284.5, -126.6, -279.4, -33), ends=(-126.3, -33.4), walk=-285.3, east=-280.3,
         crossings=[(-111.5, -107.7), (-91.9, -89.3), (-63.0, -61.6)], bars=[(-126, -117.2), (-34.2, -43.4)]),
    dict(id='sixth', name='Ridge Walk scooter lane, Sixth', find=(-280, 20, -275, 151), ends=(20.8, 150.6), walk=-281.3, east=-274.6,
         crossings=[(34.0, 37.0), (86.4, 93.6), (103.0, 105.5)], bars=[(149.4, 141)]),
    dict(id='revelle', name='Ridge Walk scooter lane, Revelle', find=(-291, 485, -284, 597), ends=(485.6, 596.5), walk=-291.2, east=-284.6,
         crossings=[(512.0, 513.6), (523.0, 525.2)], bars=[(594.2, 585.2)]),
    dict(id='urey', name='Ridge Walk scooter lane, Urey Hall', find=(-291, 633, -284, 668.2), ends=(633.2, 668.0), walk=-290.2, east=-285.0,
         crossings=[], bars=[(633.9, 640), (665.2, 659)]),
    dict(id='theatre', name='Ridge Walk scooter lane, Theatre District', find=(-347, 851, -342, 948), ends=(851.5, 944.6), walk=-348.8, east=-342.4, kind='Sidewalk',
         crossings=[(872.3, 876.8)], beds=[(851.5, 872.3), (883.0, 944.6)], bars=[(850.4 + 1.4, 859.4), (943.4, 934.2)]),
]


def main() -> None:
    source = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'data/raw/land_cover/basemap.json'
    shapes = json.loads(source.read_text())
    lanes = []
    for reach in REACHES:
        area = box(*reach['find'])
        kind = reach.get('kind', 'Bike Path')
        parts = [Polygon(ring[0], ring[1:]).buffer(0) for ring in (s['rings'] for s in shapes if s['type'] == kind and s['rings'])]
        parts = [p for p in parts if p.intersection(area).area > 0.9 * p.area]
        outline = unary_union([p.buffer(0.02) for p in parts])
        rows = []
        z0, z1 = reach['ends']
        steps = max(2, round((z1 - z0) / 4))
        for i in range(steps + 1):
            z = z0 + (z1 - z0) * i / steps
            cut = outline.intersection(LineString([(reach['find'][0] - 2, z), (reach['find'][2] + 2, z)]))
            if cut.is_empty:
                continue
            a, _, b, _ = cut.bounds
            if b - a < 4.2:
                rows.append((z, (a + b) / 2, b - a))
        width = round(statistics.median(w for *_, w in rows), 2)
        middle = [(x, z) for z, x, w in rows if abs(w - width) < 0.35]
        middle = [(middle[0][0], z0), *middle, (middle[-1][0], z1)]
        line = [[round(x, 2), round(z, 2)] for x, z in LineString(middle).simplify(0.06).coords]
        stops = [z0, *(z for c in reach['crossings'] for z in c), z1]
        beds = reach.get('beds') or list(zip(stops[::2], stops[1::2]))
        lanes.append(dict(id=reach['id'], name=reach['name'], width=width, line=line, walk=reach['walk'], east=reach['east'],
                          crossings=[list(c) for c in reach['crossings']], bars=[list(b) for b in reach['bars']],
                          beds=[list(b) for b in beds]))
        print(reach['id'], width, line)
    note = 'Scooter and bicycle lanes beside Ridge Walk. Written by map-agents/areas/ridge_walk/trace/build_lanes.py.'
    out = ROOT / 'src/world/scooterLanes/lanes.json'
    out.write_text('{\n  "note": ' + json.dumps(note) + ',\n  "lanes": [\n    ' + ',\n    '.join(json.dumps(lane) for lane in lanes) + '\n  ]\n}\n')


if __name__ == '__main__':
    main()
