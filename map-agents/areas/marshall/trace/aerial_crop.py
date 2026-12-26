"""Crop the Esri overhead (2400x2040, bounds lon -117.24125..-117.23885, lat 32.88148..32.88352) around a world box
with a labelled metre grid. Usage: aerial_crop.py raw.png out.png x0 z0 x1 z1 [scale] [overlay.json]
overlay.json: {"name": [[x,z],...]} polylines drawn in magenta."""
import sys, json
from PIL import Image, ImageDraw
raw, out, x0, z0, x1, z1 = sys.argv[1], sys.argv[2], *map(float, sys.argv[3:7])
scale = float(sys.argv[7]) if len(sys.argv) > 7 else 6
O = (32.88116, -117.23765)
IW = IH = 0
def px(x, z):
    lon = O[1] + x / 93480; lat = O[0] - z / 110900
    return (lon + 117.24125) / 0.0024 * IW, (32.88352 - lat) / 0.00204 * IH
im = Image.open(raw).convert('RGB')
IW, IH = im.size
a = px(x0, z0); b = px(x1, z1)
crop = im.crop((int(a[0]), int(a[1]), int(b[0]), int(b[1])))
W, H = int(crop.width * scale / 8), int(crop.height * scale / 8)  # native ~0.094 m/px*... normalised to `scale` px per metre
W = int((x1 - x0) * scale); H = int((z1 - z0) * scale)
crop = crop.resize((W, H), Image.LANCZOS)
d = ImDraw = ImageDraw.Draw(crop)
def to(x, z): return ((x - x0) * scale, (z - z0) * scale)
step = 5
gx = int(x0 // step * step)
while gx <= x1:
    if gx >= x0:
        d.line([to(gx, z0), to(gx, z1)], fill=(255, 255, 0) if gx % 10 == 0 else (120, 120, 0), width=1)
        if gx % 10 == 0: d.text((to(gx, z0)[0] + 2, 2), str(gx), fill=(255, 255, 0))
    gx += step
gz = int(z0 // step * step)
while gz <= z1:
    if gz >= z0:
        d.line([to(x0, gz), to(x1, gz)], fill=(0, 255, 255) if gz % 10 == 0 else (0, 110, 110), width=1)
        if gz % 10 == 0: d.text((2, to(x0, gz)[1] + 2), str(gz), fill=(0, 255, 255))
    gz += step
if len(sys.argv) > 8:
    for name, pts in json.load(open(sys.argv[8])).items():
        d.line([to(*p) for p in pts], fill=(255, 0, 255), width=2)
        d.text(to(*pts[0]), name, fill=(255, 0, 255))
crop.save(out)
