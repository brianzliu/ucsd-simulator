"""Builds the 512 px texture layers shared by all people."""
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

SIZE = 512
Image.MAX_IMAGE_PIXELS = None


def load(path, mode='RGB'):
    return Image.open(path).convert(mode)


def as_float(image):
    return np.asarray(image, np.float32) / 255


def to_image(array):
    return Image.fromarray(np.clip(array * 255 + 0.5, 0, 255).astype(np.uint8))


def crop_uv(image, box, size):
    """Cuts a UV rectangle (u0, v0, u1, v1; v up) out of an image."""
    w, h = image.size
    u0, v0, u1, v1 = box
    return image.resize(size, Image.LANCZOS, (u0 * w, (1 - v1) * h, u1 * w, (1 - v0) * h))


def luminance(rgb):
    return rgb @ np.array([0.299, 0.587, 0.114], np.float32)


def bleed(rgb, mask, steps=10):
    """Pushes colour outward past the edges of the UV islands so mip levels do not pick up the backdrop."""
    out, known = rgb * mask[..., None], mask.astype(np.float32)
    for step in range(steps):
        radius = 1.5 * 1.5 ** step
        blur = np.stack([as_float(to_image(out[..., c]).filter(ImageFilter.GaussianBlur(radius))) for c in range(3)], -1)
        weight = as_float(to_image(known).filter(ImageFilter.GaussianBlur(radius)))
        fill = blur / np.maximum(weight, 1e-3)[..., None]
        grow = (known < 0.5) & (weight > 0.02)
        out[grow] = fill[grow]
        known[grow] = 1
    rest = known < 0.5
    out[rest] = (rgb * mask[..., None]).sum((0, 1)) / max(mask.sum(), 1)
    return out


def island_mask(vt, tri_t, box, size=SIZE):
    image = Image.new('L', (size, size))
    draw = ImageDraw.Draw(image)
    u0, v0, u1, v1 = box
    uv = (vt[tri_t] - [u0, v0]) / [u1 - u0, v1 - v0]
    for t in uv:
        draw.polygon([(p[0] * size, (1 - p[1]) * size) for p in t], fill=255, outline=255)
    return np.asarray(image) > 127


def relief(folder, normal, ao, box, strength=1.0):
    """Folds and seams of a garment as a brightness map: light from above and ahead over its normal map."""
    shade = np.ones((SIZE, SIZE), np.float32)
    if normal:
        n = as_float(crop_uv(load(os.path.join(folder, normal)), box, (SIZE, SIZE))) * 2 - 1
        n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-3)
        light = np.array([0.18, 0.55, 0.82], np.float32)
        shade *= 1 + (np.clip(n @ light, 0, 1) / 0.82 - 1) * 0.75 * strength
    if ao:
        shade *= 0.35 + 0.65 * as_float(crop_uv(load(os.path.join(folder, ao), 'L'), box, (SIZE, SIZE)))
    return shade


def weave(seed, amount=0.05):
    fine = np.random.default_rng(seed).normal(0, 1, (SIZE, SIZE)).astype(np.float32)
    return 1 + fine * 0.5 * amount


def rasterise(target, uv, colour_at, triangles):
    """Fills triangles given in unit UV (v up) with colour_at(bary, triangle) -> (rgb, alpha)."""
    h, w = target.shape[:2]
    for t in triangles:
        p = uv[t] * [w, -h] + [0, h]
        x0, y0 = np.floor(p.min(0)).astype(int)
        x1, y1 = np.ceil(p.max(0)).astype(int) + 1
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, w), min(y1, h)
        if x0 >= x1 or y0 >= y1:
            continue
        gx, gy = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
        a, b, c = p
        det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(det) < 1e-9:
            continue
        l0 = ((b[1] - c[1]) * (gx - c[0]) + (c[0] - b[0]) * (gy - c[1])) / det
        l1 = ((c[1] - a[1]) * (gx - c[0]) + (a[0] - c[0]) * (gy - c[1])) / det
        l2 = 1 - l0 - l1
        inside = (l0 >= -1e-6) & (l1 >= -1e-6) & (l2 >= -1e-6)
        if not inside.any():
            continue
        rgb, alpha = colour_at(np.stack([l0, l1, l2], -1)[inside], t)
        patch = target[y0:y1, x0:x1]
        patch[inside] = patch[inside] * (1 - alpha[:, None]) + rgb * alpha[:, None]


def sample(image, uv):
    h, w = image.shape[:2]
    x = np.clip((uv[:, 0] % 1) * w - 0.5, 0, w - 1.001)
    y = np.clip((1 - uv[:, 1] % 1) * h - 0.5, 0, h - 1.001)
    x0, y0 = x.astype(int), y.astype(int)
    fx, fy = (x - x0)[:, None], (y - y0)[:, None]
    x1, y1 = np.minimum(x0 + 1, w - 1), np.minimum(y0 + 1, h - 1)
    return ((image[y0, x0] * (1 - fx) + image[y0, x1] * fx) * (1 - fy)
            + (image[y1, x0] * (1 - fx) + image[y1, x1] * fx) * fy)


def lettering(lines, width, height):
    """Block lettering as a coverage mask."""
    font_path = next((p for p in ('/System/Library/Fonts/Supplemental/Arial Bold.ttf',
                                  '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf') if os.path.exists(p)), None)
    image = Image.new('L', (width, height))
    draw = ImageDraw.Draw(image)
    y = 0
    for text, size in lines:
        font = ImageFont.truetype(font_path, size) if font_path else ImageFont.load_default()
        box = draw.textbbox((0, 0), text, font=font)
        draw.text(((width - box[2] + box[0]) / 2 - box[0], y - box[1]), text, fill=255, font=font)
        y += box[3] - box[1] + size // 4
    return as_float(image)
