"""Digitize Sixth and RIMAC against the returned geographic extent of each image."""
import argparse
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
LABELS = {
    "survey": "#ffe343", "tower": "#6ff6ff", "roof": "#ffa563", "equipment": "#ccb7ff",
    "entry": "#ff6f92", "walk": "#fff8ed", "stairs": "#ffc2da",
    "plant": "#a2f082", "sport": "#86c9ff", "edge": "#fff1a3", "sign": "#d5a6ff",
}
SIXTH = {
    "sixth_catalyst": {
        "solar east": ("equipment", [(696, 205), (792, 205), (792, 246), (696, 246)]),
        "roof headhouse": ("equipment", [(638, 220), (660, 218), (664, 235), (643, 239)]),
        "terrace facing the quad": ("roof", [(653, 265), (777, 265), (777, 306), (657, 323)]),
        "Catalyst lobby": ("entry", [(790, 322)]),
    },
    "sixth_kaleidoscope": {
        "solar banks": ("equipment", [(331, 213), (423, 213), (423, 249), (331, 249)]),
        "roof headhouse": ("equipment", [(274, 217), (297, 211), (302, 235), (279, 242)]),
        "terrace garden": ("plant", [(377, 275), (430, 274), (430, 332), (382, 332)]),
        "Kaleidoscope lobby": ("entry", [(431, 323)]),
    },
    "sixth_tapestry": {
        "solar banks": ("equipment", [(207, 482), (320, 482), (320, 520), (207, 520)]),
        "angled roof terrace": ("roof", [(350, 489), (398, 466), (424, 491), (369, 516)]),
        "roof headhouse": ("equipment", [(371, 474), (390, 466), (400, 479), (381, 487)]),
        "Tapestry lobby": ("entry", [(178, 541)]),
    },
    "sixth_mosaic": {
        "sloping lower roof": ("roof", [(536, 415), (728, 453), (724, 487), (534, 493)]),
        "kitchen roof fans and screens": ("equipment", [(573, 427), (609, 430), (612, 463), (575, 464)]),
        "Mosaic lobby": ("entry", [(625, 554)]),
    },
    "osm_the_jeannie_911401512": {
        "curved standing-seam roof": ("roof", [(765, 442), (884, 471), (898, 517), (767, 541)]),
        "lecture hall entry": ("entry", [(874, 529)]),
    },
    "sixth_academic": {
        "north roof plant": ("equipment", [(908, 202), (939, 202), (941, 266), (905, 266)]),
        "south roof plant": ("equipment", [(915, 332), (947, 332), (947, 398), (913, 398)]),
        "terrace beds": ("plant", [(821, 325), (878, 325), (878, 420), (821, 420)]),
        "academic main entry": ("entry", [(907, 451)]),
    },
    "quad": {
        "cross-campus walk": ("walk", [(510, 362), (554, 347), (622, 365), (724, 407), (811, 439), (876, 442), (974, 520)]),
        "Ridge Walk": ("walk", [(994, 149), (979, 221), (985, 316), (986, 438), (972, 531)]),
        "east courtyard lawn": ("plant", [(662, 355), (733, 336), (790, 343), (776, 407), (727, 394), (689, 374)]),
        "west courtyard lawns": ("plant", [(249, 346), (308, 350), (323, 380), (310, 410), (261, 412)]),
        "terrace stair": ("stairs", [(617, 368), (628, 354), (641, 356)]),
        "Sixth College wayfinding post": ("sign", [(923, 522)]),
        "basketball court": ("sport", [(139, 372), (230, 375), (228, 416), (136, 413)]),
    },
}
RIMAC = {
    "rimac_arena": {
        "arena roof perimeter": ("roof", [(562, 855), (592, 841), (631, 841), (665, 849), (669, 933), (564, 938)]),
        "white raised roof spine": ("roof", [(598, 846), (630, 845), (633, 934), (600, 935)]),
        "fitness roof": ("roof", [(481, 895), (553, 894), (554, 938), (483, 937)]),
        "arena public doors": ("entry", [(477, 940)]),
        "LionTree entry fascia": ("edge", [(471, 942), (483, 942)]),
        "west fitness lobby": ("entry", [(409, 914)]),
        "north access": ("entry", [(531, 862)]),
        "loading approach": ("walk", [(661, 956), (570, 957), (477, 957)]),
        "south loading curb": ("edge", [(684, 948), (675, 955), (587, 958), (563, 956), (542, 946)]),
        "Ridge Walk concourse": ("walk", [(382, 797), (386, 858), (388, 914), (395, 955)]),
        "east access steps": ("stairs", [(649, 945), (660, 950), (670, 955)]),
        "fitness roof vents": ("equipment", [(496, 880), (502, 875), (510, 879), (511, 886), (500, 888)]),
        "west service roof vents": ("equipment", [(406, 872), (415, 870), (426, 873), (428, 884), (409, 886)]),
    },
    "osm_rimac_annex_280216854": {
        "Annex main entry": ("entry", [(405, 830)]),
        "Annex roof plant": ("equipment", [(407, 810), (415, 810), (416, 819), (407, 819)]),
    },
    "fields": {
        "RIMAC turf perimeter": ("plant", [(420, 435), (632, 418), (651, 436), (666, 799), (550, 806), (439, 811)]),
        "softball perimeter": ("sport", [(432, 713), (463, 716), (505, 726), (533, 753), (549, 802), (435, 808)]),
        "softball infield": ("sport", [(435, 768), (460, 763), (480, 767), (491, 780), (494, 800), (487, 805), (439, 806)]),
        "track exterior": ("sport", [(475, 153), (486, 120), (513, 98), (542, 91), (573, 98), (598, 125), (609, 156), (614, 278), (605, 307), (579, 333), (544, 344), (511, 336), (487, 314), (476, 282)]),
        "track green": ("plant", [(498, 153), (511, 129), (540, 115), (569, 123), (588, 148), (595, 279), (501, 284)]),
        "track approach": ("walk", [(440, 123), (453, 185), (456, 253), (456, 333), (476, 361)]),
        "field retaining path": ("walk", [(404, 458), (415, 598), (428, 719), (431, 764)]),
        "north tennis enclosure": ("sport", [(210, 128), (302, 128), (303, 178), (210, 182)]),
        "south tennis enclosure": ("sport", [(186, 185), (303, 183), (302, 235), (188, 237)]),
    },
}
OBJECTS = {
    "sixth": {
        1: ("sixth_mosaic", "podium"), 2: ("sixth_academic", "podium"),
        3: ("osm_the_jeannie_911401512", "lecture"), 4: ("sixth_kaleidoscope", "podium"),
        5: ("sixth_tapestry", "podium"), 6: ("sixth_catalyst", "podium"),
        7: ("sixth_catalyst", "tower"), 8: ("sixth_mosaic", "tower"),
        9: ("sixth_tapestry", "tower"), 10: ("sixth_kaleidoscope", "tower"), 11: ("sixth_academic", "tower"),
    },
    "rimac": {369: ("rimac_arena", "arena"), 444: ("osm_rimac_annex_280216854", "annex"),
               169: ("spanos_training", "annex"), 279: ("spanos_performance", "annex")},
}


def world(lon, lat):
    return [round((lon + 117.23765) * 93480, 3), round((32.88116 - lat) * 110900, 3)]


def thin(ring, distance=0.33):
    result = []
    for point in ring[:-1]:
        if not result or sum((a - b) ** 2 for a, b in zip(point, result[-1])) > distance ** 2:
            result.append(point)
    if len(result) >= 4 and sum((a - b) ** 2 for a, b in zip(result[0], result[-1])) < distance ** 2:
        result.pop()
    return result


def trace(site, image_dir, output_dir):
    image = Image.open(image_dir / f"ucsd-{site}-imagery.png").convert("RGB")
    extent = json.loads((image_dir / f"ucsd-{site}-imagery.json").read_text())["extent"]
    west, north = world(extent["xmin"], extent["ymax"])
    east, south = world(extent["xmax"], extent["ymin"])
    width, height = image.size
    def from_pixel(x, y):
        return [round(west + x / width * (east - west), 3), round(north + y / height * (south - north), 3)]
    def from_world(x, z):
        return (x - west) / (east - west) * width, (z - north) / (south - north) * height

    suffix = "_ntplln" if site == "sixth" else ""
    source = json.loads((ROOT / f"data/raw/ucsd_building_extrusions{suffix}.geojson").read_text())
    volumes = {}
    for feature in source["features"]:
        p = feature["properties"]
        if p["objectid"] not in OBJECTS[site]:
            continue
        key, kind = OBJECTS[site][p["objectid"]]
        geo = feature["geometry"]
        polygons = geo["coordinates"] if geo["type"] == "MultiPolygon" else [geo["coordinates"]]
        for i, (ring, *holes) in enumerate(polygons):
            if holes:
                raise ValueError(f"{key} has unhandled holes")
            volumes.setdefault(key, []).append({
                "id": f"{key}_{kind}_{i + 1}", "name": p["building"], "kind": kind, "caan": p["caantext"],
                "topMeters": round(p["bldght"] * 0.3048, 3), "levels": p["levels"],
                "ring": thin([world(*vertex) for vertex in ring]),
            })
    features = {key: [{"name": name, "kind": kind, "points": [from_pixel(*p) for p in points]}
                      for name, (kind, points) in group.items()]
                for key, group in (SIXTH if site == "sixth" else RIMAC).items()}
    canvas = Image.new("RGB", (width + 240, height), "#17232b")
    canvas.paste(image, (0, 0))
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.load_default(size=11)
    for key, buildings in volumes.items():
        for i, volume in enumerate(buildings):
            pts = [from_world(*p) for p in volume["ring"]]
            kind = "tower" if volume["kind"] == "tower" else "survey"
            draw.line([*pts, pts[0]], fill=LABELS[kind], width=2)
            if i == len(buildings) - 1:
                position = tuple(sum(p[axis] for p in pts) / len(pts) for axis in (0, 1))
                draw.text(position, key.removeprefix("sixth_").removeprefix("osm_").replace("_", " "), font=font,
                          fill=LABELS[kind], stroke_width=2, stroke_fill="#17232b")
    index = 1
    y = 74
    draw.text((width + 14, 12), f"{site.upper()} · surveyed trace", fill="#ffffff", font=ImageFont.load_default(size=16))
    draw.text((width + 14, 39), "Yellow: survey footprint", fill=LABELS["survey"], font=font)
    draw.text((width + 14, 55), "Cyan: survey tower", fill=LABELS["tower"], font=font)
    for group in features.values():
        for feature in group:
            pts = [from_world(*p) for p in feature["points"]]
            kind = feature["kind"]
            color = LABELS[kind]
            if len(pts) > 1:
                draw.line(pts if kind in ("walk", "stairs", "edge") else [*pts, pts[0]], fill=color, width=2)
            x, y_pt = pts[0]
            draw.ellipse((x - 6, y_pt - 6, x + 6, y_pt + 6), fill="#17232b", outline=color)
            draw.text((x, y_pt), str(index), fill=color, font=font, anchor="mm")
            draw.text((width + 14, y), f"{index}. {feature['name']}", fill=color, font=font)
            index += 1
            y += 18
    output_dir.mkdir(parents=True, exist_ok=True)
    canvas.save(output_dir / f"{site}-trace.png")
    return {"extent": extent, "volumes": volumes, "photoFeatures": features}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source_images", type=Path)
    parser.add_argument("review_directory", type=Path)
    args = parser.parse_args()
    result = {site: trace(site, args.source_images, args.review_directory) for site in ("sixth", "rimac")}
    print(json.dumps(result, separators=(",", ":")))
