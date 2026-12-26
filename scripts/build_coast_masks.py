#!/usr/bin/env python3
"""Survey masks for the Torrey Pines bluffs: public/textures/coast_{cover,relief}.webp and src/world/coast/plants.json.

  python3 scripts/build_coast_masks.py [--cache <dir>]

Classifies USGS NAIP natural and near-infrared aerials with the 1 m ground. No aerial pixel reaches the game.
  cover   R vegetation, G lawn, B how far the coast material applies (0 on houses, streets and car parks)
  relief  R rock warmth (grey shale to rust), G sky visibility, B runoff
Both cover x -1650..-850, z -1850..650 at 1.25 m, north at the top. plants.json lists shrubs as decimetre x, z and radius.
"""
import argparse
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

sys.path.insert(0, str(Path(__file__).parent))
from build_coast_dem import CAMPUS, OUT as NORTH, ROOT, read_udm2  # noqa: E402

X0, X1, Z0, Z1, W, H = -1650, -850, -1850, 650, 640, 2000
SERVICE = "https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage"
# Houses, streets and car parks, which keep the campus land cover. World x, z.
BUILT = [
    [(-1120, -600), (-1135, -540), (-1165, -505), (-1212, -430), (-1262, -328), (-1312, -292), (-1330, -225), (-1275, -165),
     (-1195, -128), (-1205, -40), (-1245, 15), (-1245, 95), (-1200, 135), (-1175, 250), (-1100, 320), (-1010, 330), (-840, 260), (-840, -600)],
    [(-1102, -845), (-1052, -874), (-1010, -855), (-840, -765), (-840, -690), (-985, -745), (-1045, -780), (-1100, -808)],
    [(-1112, -960), (-1090, -962), (-1070, -925), (-1040, -885), (-1000, -840), (-840, -740), (-840, -960), (-1040, -985)],
]
LAUNCH_LAWN = [(-1340, -1052), (-1318, -1062), (-1302, -1060), (-1284, -1072), (-1262, -1102), (-1230, -1120), (-1195, -1121), (-1165, -1112),
               (-1148, -1085), (-1146, -1062), (-1160, -1040), (-1200, -1008), (-1212, -978), (-1225, -968), (-1255, -980), (-1277, -992),
               (-1292, -962), (-1308, -960), (-1330, -968), (-1342, -1005)]


def fetch(cache, name, z0, z1, bands):
    path = cache / name
    if not path.exists():
        lon, lat = -117.23765, 32.88116
        box = [lon + X0 / 93480, lat - z1 / 110900, lon + X1 / 93480, lat - z0 / 110900]
        url = (f"{SERVICE}?bbox={','.join(f'{v:.8f}' for v in box)}&bboxSR=4326&imageSR=4326&size={X1 - X0},{z1 - z0}"
               f"&format=png&interpolation=RSP_BilinearInterpolation&f=image&adjustAspectRatio=false&bandIds={bands}")
        subprocess.run(["curl", "-s", "-m", "120", "-o", str(path), url], check=True)
    return np.asarray(Image.open(path).convert("RGB"), dtype=np.float32)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def painted(rings, blur):
    image = Image.new("L", (X1 - X0, Z1 - Z0))
    draw = ImageDraw.Draw(image)
    for ring in rings:
        draw.polygon([(x - X0, z - Z0) for x, z in ring], fill=255)
    return nd.gaussian_filter(np.asarray(image, dtype=np.float32) / 255, blur)


def ground():
    zs, xs = np.mgrid[Z0:Z1, X0:X1].astype(np.float64) + 0.5
    campus, cx, cz = read_udm2(CAMPUS)
    north, nx, nz = read_udm2(NORTH)
    a = nd.map_coordinates(campus, [zs - cz, xs - cx], order=1, mode="nearest")
    b = nd.map_coordinates(north, [zs - nz, xs - nx], order=1, mode="nearest")
    t = smooth(-1000, -988, zs)
    return b * (1 - t) + a * t


def sky_view(height):
    """Mean open sky over eight directions, from horizons out to 40 m."""
    total = np.zeros_like(height)
    for k in range(8):
        dx, dz = np.cos(k * np.pi / 4), np.sin(k * np.pi / 4)
        horizon = np.zeros_like(height)
        for reach in (2, 4, 7, 12, 20, 40):
            other = nd.shift(height, (dz * reach, dx * reach), order=1, mode="nearest")
            horizon = np.maximum(horizon, (other - height) / reach)
        total += 1 - horizon / np.sqrt(1 + horizon ** 2)
    return total / 8


def runoff(height):
    """Steepest-descent flow accumulation at 2.5 m, log scaled."""
    z = nd.zoom(nd.gaussian_filter(height, 1.2), 0.4, order=1)
    rows, cols = z.shape
    flow = np.ones(z.size)
    flat = z.ravel()
    steps = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]
    for i in np.argsort(-flat):
        r, c = divmod(int(i), cols)
        best, to = 0.0, -1
        for dr, dc in steps:
            rr, cc = r + dr, c + dc
            if 0 <= rr < rows and 0 <= cc < cols:
                drop = (flat[i] - flat[rr * cols + cc]) / (1.414 if dr and dc else 1)
                if drop > best:
                    best, to = drop, rr * cols + cc
        if to >= 0:
            flow[to] += flow[i]
    wide = nd.zoom(np.log2(flow.reshape(rows, cols)), 2.5, order=1)[: height.shape[0], : height.shape[1]]
    return smooth(3.0, 9.5, wide)


def main():
    args = argparse.ArgumentParser()
    args.add_argument("--cache", default=str(ROOT / "data/raw/coast_naip"))
    cache = Path(args.parse_args().cache)
    cache.mkdir(parents=True, exist_ok=True)
    bands = [-1850, -1225, -600, 25, 650]
    pairs = list(zip(bands, bands[1:]))
    natural = np.concatenate([fetch(cache, f"nat{i}.png", a, b, "0,1,2") for i, (a, b) in enumerate(pairs)])
    infrared = np.concatenate([fetch(cache, f"nir{i}.png", a, b, "3,0,1") for i, (a, b) in enumerate(pairs)])
    red, green, blue = np.moveaxis(natural, 2, 0)
    nir = infrared[..., 0]
    ndvi = (nir - red) / (nir + red + 1)
    light = natural.mean(axis=2)
    height = ground()
    gz, gx = np.gradient(nd.gaussian_filter(height, 1))
    slope = np.hypot(gx, gz)
    land = smooth(3.2, 4.4, height)

    # Bare rock and dirt sit near -0.04 in sun and shade alike; dormant sage reaches 0.06 and green shrubs 0.2.
    vegetation = smooth(-0.025, 0.12, nd.gaussian_filter(ndvi, 0.6)) * land
    golf = smooth(0.0, 0.1, nd.gaussian_filter(ndvi, 2)) * smooth(1, 8, nd.gaussian_filter(green - red, 2)) * smooth(70, 88, nd.gaussian_filter(light, 2))
    golf *= 1 - smooth(0.25, 0.4, slope)
    golf[:, : -1260 - X0] = 0
    lawn = np.maximum(nd.gaussian_filter(golf, 1.5), painted([LAUNCH_LAWN], 1.5))
    built = painted(BUILT, 4)
    influence = 1 - built

    # Rock hue where it is lit and bare; filled from its surroundings elsewhere.
    hue = (red - blue) / (red + blue + 1)
    known = smooth(70, 95, light) * (1 - vegetation) * (1 - lawn) * land + 1e-3
    warmth = nd.gaussian_filter(hue * known, 5) / nd.gaussian_filter(known, 5)
    print("hue percentiles", np.percentile(hue[known > 0.8], [2, 25, 50, 75, 98]).round(3))
    warmth = smooth(0.03, 0.27, warmth)

    view = sky_view(height)
    water = runoff(height) * smooth(4.5, 9, height)

    def save(name, channels):
        stack = np.stack([np.clip(c, 0, 1) for c in channels], -1)
        image = Image.fromarray((stack * 255).astype(np.uint8)).resize((W, H), Image.Resampling.LANCZOS)
        path = ROOT / "public/textures" / name
        image.save(path, quality=82, method=6)
        print(path.name, path.stat().st_size // 1024, "KB")

    save("coast_cover.webp", [vegetation, lawn, influence])
    save("coast_relief.webp", [warmth, smooth(0.35, 1.0, view), water])

    # Shrubs: peaks of the vegetation signal, spaced by their own size.
    rng = np.random.default_rng(1909)
    dense = nd.gaussian_filter(vegetation * (1 - lawn) * smooth(0.9, 0.99, influence), 1.0)
    size = np.clip(nd.distance_transform_edt(dense > 0.45), 0, 2.4)
    score = size + rng.random(size.shape) * 0.8
    peaks = (score == nd.maximum_filter(score, 5)) & (dense > 0.5) & (height > 3.4)
    rows, cols = np.nonzero(peaks)
    jitter = rng.random((2, len(rows)))
    plants = [[int((X0 + c + u) * 10), int((Z0 + r + v) * 10), int(6 + size[r, c] * 5)] for r, c, u, v in zip(rows, cols, *jitter)]
    (ROOT / "src/world/coast/plants.json").write_text(json.dumps([n for p in plants for n in p], separators=(",", ":")) + "\n")
    print(len(plants), "shrubs")


if __name__ == "__main__":
    main()
