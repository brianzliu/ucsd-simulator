"""Builds src/world/sunGod/site.json: the ground between Ridge Walk and Library Walk (Sun God Lawn, Mandeville, the grove).

    python3 build_site.py <basemap.json> <game.json> <out.json> [<preview.png> <aerial.jpg> <ucsd_trees.json>]

basemap.json holds the ground polygons of the campus GIS basemap as [{type, rings}], in world metres; game.json the
footprints and road centrelines of the game (dump_game.mjs). Both stay outside the repository. Needs shapely.
Surfaces come out disjoint, apart from a 12 cm tuck of the lower one under the higher one, so no gap can open.
"""
import json
import sys

from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box
from shapely.ops import linemerge, unary_union

basemap, game = json.load(open(sys.argv[1])), json.load(open(sys.argv[2]))


def shape(item):
    outer, *holes = item["rings"]
    return Polygon(outer, holes).buffer(0)


def kinds(*names):
    return unary_union([shape(p) for p in basemap if p["type"] in names])


def at(*indexes):
    return unary_union([shape(basemap[i]) for i in indexes])


def line(path_id):
    path = next(p for p in game["paths"] if p["id"] == path_id)
    return LineString([p[:2] for p in path["points"]]), path["widthMeters"]


# Mandeville Lane starts where its two kerbs run parallel. North of that the site draws the junction.
LANE, LANE_START = "osm_mandeville_lane_42853555", 346


def ribbon(path_id, margin=0.0):
    centre, width = line(path_id)
    if path_id == LANE:
        centre = centre.intersection(box(-200, LANE_START, 0, 600))
    return centre.buffer(width / 2 + margin, cap_style=2, join_style=1)


# ---- Where the site reaches ---------------------------------------------------------------------------------------
ridge, _ = line("ridge_walk")
west_edge = [p for p in ridge.coords if 120 < p[1] < 480]
west_edge.sort(key=lambda p: p[1])
east_of_ridge = Polygon([*west_edge, (40, west_edge[-1][1]), (40, west_edge[0][1])]).buffer(0)
core = box(-300, 163.3, 2.4, 455).union(box(-300, 158, -208, 164)).difference(Polygon([(-300, 361.2), (-172, 361.2), (-172, 378), (-133, 378), (-133, 384), (-166, 384), (-166, 455), (-300, 455)]))
north_grove = at(103, 104, 105).union(kinds("Bike Path").intersection(box(-150, 118, 0, 170))).buffer(2).buffer(-2).intersection(box(-151, 118, 2.4, 170))
south_grove = at(82, 101).intersection(box(-91, 400, 2.4, 470))
region = unary_union([core, north_grove, south_grove]).intersection(east_of_ridge)

solid = [Polygon(b["ring"]).buffer(0) for b in game["blds"] if b["ring"] and b["id"] != "sun_god_lawn_grounds"]
buildings = unary_union(solid + [shape(p) for i, p in enumerate(basemap) if p["type"] in ("Building", "Miscellaneous Structures") and i != 16])  # 16 is Mandeville with its terraces
# The Mandeville courts lie a storey lower, so nothing is laid across the holes of its outline.
mandeville_courts = box(-276.6, 339, -229.2, 361.4)
# Paths of the game whose ribbons this site replaces. It draws them all, and `walks` below guides people over them.
REPLACED = ["osm_rupertus_lane_1025633001", "osm_cycleway_1481026544", "osm_cycleway_947605122", "osm_cycleway_366188240", "osm_cycleway_1481026546", "osm_cycleway_1481026541",
            "osm_cycleway_1322974579", "osm_pedestrian_987878114", "osm_footway_99148878", "osm_footway_1078326953", "osm_footway_1078326965", "osm_footway_989744721",
            "osm_footway_1264869719", "osm_footway_1238893288", "osm_steps_1025633005", "osm_steps_1078326954", "osm_lyman_avenue_601935026", "osm_living_street_38017954",
            "osm_footway_1575635935", "osm_footway_99148879", "osm_footway_139958519"]
kept = [p for p in game["paths"] if p["id"] not in REPLACED and p["id"] not in ("library_walk", "osm_footway_77730583")]
# Paving that districts/central lays already.
other_paving = unary_union([box(-176.4, 247.3, -156, 252.2), box(-197, 241.2, -187, 246.5), box(-188, 185, -176.6, 222),
                            box(-57.6, 169.2, -41.4, 174.1), box(-25.4, 203.1, -11.6, 206.8), box(-37, 221.6, -30.2, 225.6)])
# Mandeville's east deck is open to the sky, although the outline of the building in the game covers it.
buildings = buildings.difference(box(-229.2, 320, -217, 359.8))
taken = unary_union([*[ribbon(p["id"], 0.06 if p.get("road") else -0.04) for p in kept],
                     buildings.buffer(-0.25), mandeville_courts, other_paving.buffer(-0.1)])
region = region.difference(taken)

# ---- Surfaces, highest first ----------------------------------------------------------------------------------------
gis_walk = kinds("Walking Path", "Sidewalk")
# The walk and the bike path from Mandeville Lane to Library Walk are newer than the basemap: traced on the aerial.
new_bike = LineString([(-104, 306), (-97.5, 312.8), (-92.5, 317), (-87.5, 320.6), (-80, 325), (-72, 328.4), (-62, 330.2), (-48, 331), (-35, 330.7), (3, 330)]).buffer(1.7, cap_style=2)
new_walk = LineString([(-96, 325), (-93, 328.6), (-88, 332.4), (-82, 335), (-74, 336.4), (-60, 336.4), (-20, 336), (3, 335.6)]).buffer(1.75, cap_style=2)
gis_walk = gis_walk.union(new_walk).difference(new_bike)
bike = kinds("Bike Path").union(new_bike).intersection(region)
asphalt = unary_union([at(20, 21, 22, 362, 297, 333, 334, 335), kinds("Street").intersection(box(-210, 160, -150, 200))]).intersection(region)
# The basemap leaves roads and newer paving blank. The drop-off loop and the lane mouth are asphalt, small strips are walks.
blank = region.difference(unary_union([shape(p) for p in basemap])).buffer(-0.3).buffer(0.32)
mouth = Polygon([(-114, 330), (-103.4, 324), (-102.6, 327.5), (-100.6, 335), (-98.6, 340.5), (-95, 347), (-104.6, 347), (-107.6, 342), (-110.6, 338.6), (-114, 336.6)])
loop = unary_union([g for g in blank.geoms if g.intersects(box(-150, 330, -130, 333))]).difference(box(-103, 300, -80, 420)).difference(box(-112, 338.6, -80, 420))
passage = Polygon([(-93.6, 319), (-90.8, 321.4), (-100.8, 332), (-102.8, 327.5)])
asphalt = asphalt.union(unary_union([loop, mouth, passage]).intersection(region))
strips = unary_union([g for g in blank.difference(unary_union([loop, mouth, passage, new_bike, new_walk]).buffer(0.2)).geoms if 5 < g.area < 260 and not g.intersects(box(-99, 300, -2, 341))])
gis_walk = gis_walk.union(strips)
islands = kinds("Planter").intersection(at(20, 21, 22).convex_hull).union(at(74))

# Traced on the aerial of 17 April 2026: the decomposed granite of the Mandeville terrace and garden, and its east deck.
terrace = unary_union([box(-285.1, 330.3, -229.7, 339), box(-285.1, 330.3, -276.6, 361.2)])
garden = Polygon([(-272.1, 316.6), (-268.8, 317.4), (-272, 319.3), (-271, 321.4), (-268, 322.5), (-262, 322.9), (-256, 322.4), (-252.8, 321), (-251, 318), (-250, 314),
                  (-250.3, 310.6), (-247.6, 309.3), (-247.1, 313.6), (-245.4, 315.8), (-242.4, 320), (-238.5, 320.8), (-240.2, 323), (-241.8, 327.4), (-239, 330.3),
                  (-274.7, 330.3), (-273.7, 327.5), (-275.4, 326.4), (-278.3, 323.4), (-274, 320.4), (-272.1, 319)]).buffer(0)
garden_beds = unary_union([Polygon([(-273.4, 330.3), (-272.4, 327.8), (-270, 325.8), (-265.6, 326.7), (-261, 325.4), (-258, 324.2), (-254, 324.6), (-249, 328), (-246.6, 330.3)])])
granite = terrace.union(garden.difference(garden_beds)).union(Polygon([(-259.8, 253.8), (-251.6, 248.6), (-250, 250.6), (-257, 254.6)])).difference(gis_walk.difference(box(-285.1, 316, -229.7, 361.2)))
granite = granite.union(gis_walk.intersection(box(-276, 319, -238.6, 330.4)))
deck = box(-229.7, 328.2, -220.9, 359.7)
cafe = Polygon([(-152, 387), (-146.5, 391), (-141.5, 392.5), (-142.5, 397), (-144, 400.5), (-149, 403), (-154, 402.6), (-157.6, 399.5), (-158, 396), (-161.5, 393.5), (-164.5, 392.6)])
granite = granite.union(cafe)
arrival = Polygon([(-172, 351), (-163, 344), (-157, 339), (-156, 333), (-160, 329), (-164, 320), (-161, 304), (-157, 304), (-157.5, 324), (-152, 329.5), (-140, 333), (-122, 333), (-109, 339.5), (-110, 342), (-122, 337.5), (-147, 337.5), (-147, 351)])

layers = {}
used = Polygon()


def layer(name, area):
    """Takes what the layers above have left."""
    global used
    area = area.intersection(region)
    layers[name] = area.difference(used)
    used = used.union(area)


rose = unary_union([arrival, box(-276, 224, -266.4, 233), Polygon([(-243.2, 226.5), (-238.8, 226.5), (-240.6, 233.6), (-244.5, 233.6)]), Polygon([(-199.8, 253.6), (-196.4, 249.6), (-192.6, 252.6), (-196.4, 256.8)]),
                    Polygon([(-181, 271), (-177.4, 266.6), (-172.4, 270.6), (-176.4, 275.4)])])
crossing = unary_union([Polygon([(-92.2, 319.6), (-88.8, 322.6), (-96, 330.4), (-98.6, 334.4), (-101.2, 331.3)]), Polygon([(-97.8, 316), (-92.6, 320.2), (-97.3, 325.6), (-98.8, 324.6), (-99.6, 318.4)]),
                        Polygon([(-88.4, 317.2), (-85.4, 314.6), (-82, 317.4), (-84.8, 320)])]).difference(new_bike)
layer("rose", rose.intersection(gis_walk.union(bike)))
layer("pale", unary_union([crossing, deck, box(-161.5, 406.6, -145.8, 409.2)]))
layer("concrete", gis_walk.difference(granite))
layer("bike", bike)
layer("asphalt", asphalt.difference(islands))
layer("granite", granite)
layer("lawn", kinds("Grass").intersection(box(-300, 200, 0, 400)).union(Point(-166, 337.5).buffer(9.2).difference(arrival)))
# The slope beside the southern car park lies under the trees and is as bare as the grove.
wooded = box(-95, 344, -20, 420)
mulched = [i for i, p in enumerate(basemap) if p["type"] == "Planter" and i not in (1, 53, 72, 73, 74, 81, 82, 83, 84, 85, 86, 87, 88, 96, 98, 99, 100, 101, 102, 103, 104, 105, 106, 266)]
layer("mulch", at(*mulched).difference(wooded.difference(at(77))).union(garden_beds))
layer("litter", region)

ORDER = ["rose", "pale", "concrete", "bike", "asphalt", "granite", "lawn", "mulch", "litter"]


def parts(area):
    return [g for g in getattr(area, "geoms", [area]) if isinstance(g, Polygon) and g.area > 0.25]


def tidy(area):
    """Drops slivers under 16 cm, then thins the line to what 2.5 cm of error allows."""
    return area.buffer(-0.08, join_style=2).buffer(0.08, join_style=2).simplify(0.025)


out = {}
above = Polygon()
for name in ORDER:
    area = tidy(layers[name])
    tucked = area.buffer(0.12, join_style=2).intersection(area.union(above)).intersection(region) if not above.is_empty else area
    above = above.union(area)
    layers[name] = area
    out[name] = [[[[round(x, 2), round(z, 2)] for x, z in list(ring.coords)[:-1]] for ring in (p.exterior, *p.interiors) if abs(Polygon(ring).area) > 0.05] for p in parts(tucked)]

# ---- Kerbs: where asphalt meets anything but another road or the bike path ------------------------------------------------
road = layers["asphalt"]
open_ends = unary_union([ribbon(LANE, 0.6), ribbon("ridge_walk", 0.3), layers["bike"].buffer(0.3), crossing.buffer(0.35), ribbon("library_walk", 0.6),
                         box(-206, 160, -150, 164), region.envelope.exterior.buffer(0.3)])
edge = road.boundary.intersection(region.buffer(-0.02)).difference(open_ends)
# The living street through the grove has no kerb.
edge = edge.difference(box(-92, 180, -30, 262))
lawn_edge = max(layers["lawn"].geoms, key=lambda g: g.area).exterior.intersection(layers["mulch"].buffer(0.2))


def lines(shape_, minimum):
    merged = linemerge(shape_) if shape_.geom_type == "MultiLineString" else shape_
    return [[[round(x, 2), round(z, 2)] for x, z in g.simplify(0.03).coords] for g in getattr(merged, "geoms", [merged]) if g.length > minimum]



# ---- Centre lines: a rough line by hand, moved to the middle of the paving it runs over ------------------------------------
def centred(rough, area):
    course, points, widths = LineString(rough), [], []
    station = 0.0
    while station <= course.length:
        p, q = course.interpolate(max(0, station - 0.5)), course.interpolate(min(course.length, station + 0.5))
        here = course.interpolate(station)
        length = p.distance(q)
        nx, nz = -(q.y - p.y) / length, (q.x - p.x) / length
        cut = LineString([(here.x - nx * 6, here.y - nz * 6), (here.x + nx * 6, here.y + nz * 6)]).intersection(area)
        spans = [g for g in getattr(cut, "geoms", [cut]) if g.length > 1 and g.distance(here) < 0.8]
        if spans:
            middle, width = spans[0].interpolate(0.5, normalized=True), spans[0].length
            if width < 6.5:
                points.append((middle.x, middle.y))
                widths.append(width)
        station += 3
    points = [rough[0] if Point(rough[0]).distance(Point(points[0])) > 2.5 else points[0], *points[1:]]
    if Point(rough[-1]).distance(Point(points[-1])) > 1:
        points.append(rough[-1])
    for _ in range(3):
        points = [points[0], *[tuple((a + 2 * b + c) / 4 for a, b, c in zip(points[i - 1], points[i], points[i + 1])) for i in range(1, len(points) - 1)], points[-1]]
    return LineString(points).simplify(0.06), sorted(widths)[len(widths) // 2]


paved = unary_union([layers["rose"], layers["pale"], layers["concrete"]]).buffer(0.1)
wheels = unary_union([layers["bike"], layers["rose"].intersection(kinds("Bike Path").buffer(1)), layers["asphalt"].intersection(new_bike)]).buffer(0.1)
ROUTES = [
    ("sungod_bike_main", "Rupertus Bike Path", "bike", [(-276.4, 161), (-276.4, 196), (-272, 212), (-262, 219.5), (-247, 227), (-222, 238), (-203, 249), (-190, 259), (-175, 273), (-160, 288), (-145, 294.5), (-125, 299), (-108, 303), (-104, 306), (-97.5, 312.8), (-92.5, 317), (-87.5, 320.6), (-80, 325), (-72, 328.4), (-62, 330.2), (-48, 331), (-35, 330.7), (1, 330)]),
    ("sungod_bike_west", "Ridge Walk Bike Path", "bike", [(-268, 224), (-268, 240), (-271, 254), (-283, 271), (-287, 285), (-287, 318), (-291, 337), (-299, 353)]),
    ("sungod_bike_north", "Warren College Walk Bike Path", "bike", [(-73.5, 132), (-77, 155), (-88, 180), (-92.5, 222), (-87.5, 252), (-92, 285), (-100, 299), (-106, 303.5)]),
    ("sungod_rupertus", "Rupertus Lane", "walk", [(-280, 226), (-268, 230), (-243, 239), (-222, 244), (-204, 254), (-190, 265), (-175, 279), (-160, 293), (-150, 298), (-135, 301), (-118, 306), (-104, 314.5), (-96, 325), (-93, 328.6), (-88, 332.4), (-82, 335), (-74, 336.4), (-60, 336.4), (-20, 336), (2, 335.6)]),
    ("sungod_south_walk", "Sun God Lawn South Walk", "walk", [(-290, 309), (-283, 314), (-276, 315.5), (-258, 311), (-240, 304.5), (-225, 298), (-210, 298), (-190, 302), (-163, 297.5), (-159, 296)]),
    ("sungod_north_arc", "Sun God Lawn North Walk", "walk", [(-281, 256), (-268, 255), (-255, 251), (-246, 243), (-241, 233), (-239, 220), (-247, 214), (-258, 203), (-263, 190), (-265, 178), (-270, 168)]),
    ("sungod_club_walk", "Faculty Club Walk", "walk", [(-240, 219), (-222, 222.5), (-211, 226.5), (-205, 226)]),
    ("sungod_club_steps", "Faculty Club South Walk", "walk", [(-205, 226), (-203, 234), (-201, 245), (-204, 253.5)]),
    ("sungod_club_arc", "Faculty Club Garden Walk", "walk", [(-200, 247), (-192, 248), (-184, 253), (-180, 256)]),
    ("sungod_lot_walk", "Faculty Club Lot Walk", "walk", [(-244.5, 166), (-247, 207)]),
    ("sungod_grove_walk", "Eucalyptus Grove Walk", "walk", [(-175, 277.5), (-165, 267.5), (-150, 260.5), (-120, 262.5), (-60, 265)]),
    ("sungod_loop_walk", "Mandeville Auditorium Walk", "walk", [(-158.5, 298), (-159.5, 306), (-158.5, 320), (-152, 332), (-140, 336), (-122, 336), (-110, 340)]),
    ("sungod_garden_walk", "Mandeville Garden Walk", "granite", [(-249, 310), (-249, 318), (-256, 325), (-270, 324), (-276, 330), (-279, 336.5), (-279, 358)]),
    ("sungod_lane_east", "Mandeville Lane Walk", "walk", [(-93.5, 332), (-90, 346), (-84, 375), (-79, 395), (-78, 410), (-66, 446)]),
    ("sungod_cafe_walk", "Mandeville Cafe Walk", "walk", [(-160, 392.5), (-145, 396.5), (-131, 399), (-118, 404.5), (-98, 404.5)]),
    ("sungod_center_walk", "International Center Walk", "walk", [(-152, 421), (-140, 417), (-128, 411), (-120, 405)]),
    ("sungod_lyman", "Lyman Avenue", "road", [(-92, 319), (-76, 305), (-58, 284), (-34, 259), (1, 225)]),
    ("sungod_lyman_east", "Lyman Avenue East", "road", [(-38, 264), (1, 264)]),
    ("sungod_living_street", "Student Health Drive", "road", [(-57, 272), (-55, 250), (-53, 240), (-64, 222), (-76, 215), (-77, 200)]),
]
walks = []
for path_id, name, kind, rough in ROUTES:
    if kind in ("road", "granite"):
        course, width = LineString(rough), 5 if kind == "road" else 3
    else:
        course, width = centred(rough, wheels if kind == "bike" else paved)
    walks.append({"id": path_id, "name": name, "width": round(width, 1), "wheels": kind in ("bike", "road"), "points": [[round(x, 2), round(z, 2)] for x, z in course.coords]})
    print(path_id, round(width, 1), len(course.coords), round(course.hausdorff_distance(LineString(rough)), 1))

# ---- Trees of the grove ---------------------------------------------------------------------------------------------------
# The inventory of the game holds about half of the trunks. More stand wherever the aerial shows canopy, at least 5.7 m
# apart, clear of paving, walls and the Violet V fences. Their exact places are estimated.
VIOLET = [[(-105, 208.3), (-109.7, 251.1), (-122, 243.4)], [(-126.1, 288.9), (-100.8, 274.2), (-125.5, 258.7)]]


def grove_trees(inventory, aerial):
    import random

    from PIL import Image, ImageFilter
    shade = Image.open(aerial).convert("L").resize((330, 330), Image.BOX).filter(ImageFilter.GaussianBlur(2.2))
    pick = random.Random(1983)
    floor = layers["litter"].buffer(-1.1)
    keep_off = unary_union([buildings.buffer(2.6), layers["concrete"].buffer(1), layers["bike"].buffer(1), layers["asphalt"].buffer(1.1), *[LineString(v).buffer(1.3) for v in VIOLET],
                            box(-59, 283, -10, 334), box(-190, 224, -154, 262), Point(-166, 337.5).buffer(12), box(-166, 384, -140, 412)])
    ground = floor.difference(keep_off)
    from shapely.prepared import prep
    ready = prep(ground)
    stand = {}
    def near(x, z, reach):
        return any((x - a) ** 2 + (z - b) ** 2 < reach * reach for i in range(int(x // 6) - 1, int(x // 6) + 2) for j in range(int(z // 6) - 1, int(z // 6) + 2) for a, b in stand.get((i, j), ()))
    for x, z, *_ in json.load(open(inventory))["trees"]:
        if -310 < x < 20 and 90 < z < 480:
            stand.setdefault((int(x // 6), int(z // 6)), []).append((x, z))
    trees = []
    for _ in range(60000):
        x, z = pick.uniform(-215, 2), pick.uniform(118, 455)
        light = shade.getpixel((min(329, int(x + 300)), max(0, min(329, int(z - 140)))))
        if light > 108 or near(x, z, 5.7) or not ready.contains(Point(x, z)):
            continue
        stand.setdefault((int(x // 6), int(z // 6)), []).append((x, z))
        trees.append([round(x, 1), round(z, 1), round(pick.uniform(14, 23), 1)])
    return trees


site = {
    "note": "Generated by map-agents/areas/muir/trace/sun_god/build_site.py. World metres, x east and z south.",
    "surfaces": out,
    "region": [[[round(x, 1), round(z, 1)] for x, z in list(ring.coords)[:-1]] for p in parts(region.simplify(0.1)) for ring in (p.exterior, *p.interiors)],
    "replaced": REPLACED,
    "laneStart": LANE_START,
    "walks": walks,
    "violet": VIOLET,
    "kerbs": lines(edge, 0.8),
    "mowStrips": lines(lawn_edge, 1.5),
}
if len(sys.argv) > 6:
    site["trees"] = grove_trees(sys.argv[6], sys.argv[5])
    print(len(site["trees"]), "trees")
json.dump(site, open(sys.argv[3], "w"), separators=(",", ":"))
print({k: (round(v.area), len(out[k]), sum(len(r) for p in out[k] for r in p)) for k, v in layers.items()}, len(site["kerbs"]), len(site["mowStrips"]))

if len(sys.argv) > 4:
    from PIL import Image, ImageDraw
    k, x0, z0 = 5, -300, 100
    pic = Image.new("RGB", (305 * k, 372 * k), (60, 60, 60))
    if len(sys.argv) > 5:
        pic.paste(Image.open(sys.argv[5]).resize((1650, 1650)), (0, 40 * k))
    tone = dict(rose=(220, 160, 140), pale=(255, 255, 255), concrete=(205, 205, 200), bike=(120, 120, 125), asphalt=(70, 70, 80), granite=(215, 180, 120), lawn=(70, 150, 50), mulch=(120, 70, 40), litter=(200, 170, 150))
    place = lambda ring: [((x - x0) * k, (z - z0) * k) for x, z in ring]
    for name in reversed(ORDER):
        for outer, *holes in out[name]:
            mask = Image.new("L", pic.size, 0)
            pen = ImageDraw.Draw(mask)
            pen.polygon(place(outer), fill=255)
            for hole in holes:
                pen.polygon(place(hole), fill=0)
            pic.paste(tone[name], (0, 0), mask)
    pen = ImageDraw.Draw(pic)
    for key, colour in (("kerbs", (255, 0, 0)), ("mowStrips", (0, 255, 255))):
        for l in site[key]:
            pen.line(place(l), fill=colour, width=2)
    for walk in walks:
        pen.line(place(walk["points"]), fill=(0, 0, 255), width=2)
    for x, z, _ in site.get("trees", []):
        pen.ellipse([(x - x0) * k - 5, (z - z0) * k - 5, (x - x0) * k + 5, (z - z0) * k + 5], fill=(0, 90, 0))
    pic.save(sys.argv[4])
