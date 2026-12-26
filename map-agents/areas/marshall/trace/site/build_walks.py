#!/usr/bin/env python3
"""Writes src/world/marshallWalks.json: OpenStreetMap walks added since the snapshot in data/raw, and the routes over
the site paving. Also writes the marshall-east-* ground features of terrainSculpt.json. usage: build_walks.py <osm.json with n and w maps> <game_ground.bin>"""
import json, os, sys
import numpy as np
from scipy import ndimage as nd
from site_data import EAST_WALK, ROUTES

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../../..'))
osm = json.load(open(sys.argv[1])); X0, Z0 = -345., -290.
dem = np.fromfile(sys.argv[2], np.float32).reshape(2, 560, 480)[0]
N = {int(q): ((v['lon'] + 117.23765) * 93480, -(v['lat'] - 32.88116) * 110900) for q, v in osm['n'].items()}
RIBBONS = {  # way: width in metres, read off the aerial where it is paved in the scan
    1597065884: 2.0, 1597065885: 1.8, 1597065886: 1.8, 1597065887: 1.8, 1596222336: 2.4, 1596222337: 2.4, 1596222338: 2.4,
    1596222340: 2.4, 1596222341: 2.4, 1596222339: 2.4, 1596222342: 2.4, 1596225270: 2.4, 1596225272: 2.4, 1596225271: 2.4,
    1596783420: 1.8, 1596783421: 1.8, 1596807507: 2.4, 1596807510: 2.0, 1596807511: 2.0, 1597134202: 2.6, 1597134211: 2.6,
    1597134204: 2.6, 1597134206: 2.6, 1597134208: 1.8, 1597134209: 1.8, 1597065872: 1.8, 1597134193: 2.0, 1596222331: 1.8}
walks = []
at = lambda x, z: float(nd.map_coordinates(dem, [[(z - Z0) / .5 - .5], [(x - X0) / .5 - .5]], order=1, mode='nearest')[0])
for id, width in RIBBONS.items():
    way = osm['w'][str(id)]; pts = [[round(v, 2) for v in N[n]] for n in way['nodes']]; walk = dict(id=f'osm_marshall_{id}', width=width, points=pts)
    if way['tags']['highway'] == 'steps':
        # Mapped step counts are missing: take them from the lidar just beyond both ends, at 15 cm a riser.
        a, b = np.array(pts[0]), np.array(pts[-1]); u = (b - a) / np.hypot(*(b - a)); rise = abs(at(*(b + u * .6)) - at(*(a - u * .6)))
        walk.update(stairs=True, steps=max(1, round(rise / .15))); print(id, 'rise', round(rise, 2), 'run', round(float(np.hypot(*(b - a))), 2), walk['steps'])
    walks.append(walk)
for id, (width, pts) in ROUTES.items(): walks.append(dict(id=id, width=width, onPaving=True, points=pts))
with open(os.path.join(ROOT, 'src/world/marshallWalks.json'), 'w') as f:
    f.write('[\n' + ',\n'.join(json.dumps(w, separators=(',', ':')) for w in walks) + '\n]\n')

path = os.path.join(ROOT, 'src/world/terrainSculpt.json')
lines = [l for l in open(path).read().rstrip().split('\n')[:-2] if '"id": "marshall-east-' not in l]   # the file ends in "  ]", "}"
new = [dict(id=f'marshall-east-{k}', op='corridor', note='Walk with stairs and switchback ramps east of the Social Sciences Research Building, at the heights of the fall 2025 photogrammetry.',
            points=EAST_WALK[k], halfWidth=1.7 if k == 'steps' else 1.3, blend=1.2 if k == 'steps' else 2.0, detail=1) for k in ('upper-ramp', 'lower-ramp', 'steps')]
lines[-1] = lines[-1].rstrip(',') + ',\n' + ',\n'.join('    ' + json.dumps(f) for f in new)
text = '\n'.join(lines) + '\n  ]\n}\n'; json.loads(text)
open(path, 'w').write(text)
