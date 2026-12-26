#!/usr/bin/env python3
"""Packs the photographed textures for phones into ASTC blocks, which the graphics card reads as they are.

On a phone they replace the .webp and .png files that the script reads, so nothing has to be unpacked while the
campus loads, and they take a sixth to a ninth of the memory. src/engine/phoneTextures.ts loads them. Run this again
after changing one of the sources. Needs Xcode for its TextureConverter.

    python3 scripts/build_phone_textures.py [name ...]

File: 'UCTX', then block edge, width, height, layers and levels as 32-bit numbers, then every level from the largest
down, layer after layer.
"""
import gzip
import subprocess
import struct
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent / 'public'
OUT = ROOT / 'textures/phone'
CONVERTER = '/Applications/Xcode.app/Contents/Developer/usr/bin/TextureConverter'

read = lambda name, mode='RGBA': np.asarray(Image.open(ROOT / name).convert(mode))
split = lambda strip, size: list(strip.reshape(-1, size, size, strip.shape[-1]))


def ground():
    surface, chroma = split(read('textures/ground/surface.webp', 'RGB'), 1024), split(read('textures/ground/chroma.webp', 'RGB'), 1024)
    return [np.dstack([layer, chroma[i // 3][..., i % 3]]) for i, layer in enumerate(surface)]


def people():
    layers = []
    for k in range(5):
        colour, alpha = read(f'people/layers-{k}.webp', 'RGB'), read(f'people/layers-{k}-alpha.webp', 'RGB')[..., :1]
        layers += split(np.dstack([colour, alpha]), 512)
    # Half the size of the desktop, each texel the mean of four.
    return [((l[::2, ::2].astype(int) + l[1::2, ::2] + l[::2, 1::2] + l[1::2, 1::2] + 2) >> 2).astype(np.uint8) for l in layers]


# Name, layers, block edge, whether the colours are screen colours, whether the last row comes first.
TEXTURES = {
    'ground': (ground, 4, False, False),
    'bark': (lambda: split(read('textures/plants/bark.webp'), 768) + split(read('textures/plants/bark_surface.webp'), 768), 5, False, False),
    'leaves': (lambda: [read('textures/plants/leaves.webp')], 5, True, False),
    'leaves_surface': (lambda: [read('textures/plants/leaves_surface.webp')], 5, False, False),
    'people': (people, 5, True, False),
    'splatmap': (lambda: [read('textures/ucsd_splatmap.png')], 5, False, True),
    'coast_cover': (lambda: [read('textures/coast_cover.webp')], 4, False, True),
    'coast_relief': (lambda: [read('textures/coast_relief.webp')], 4, False, True),
}


def halved(layer, colour):
    """Mean of four texels, as light where the colours are screen colours, like the graphics card."""
    x = layer.astype(float) / 255
    if colour:
        x[..., :3] = np.where(x[..., :3] <= 0.04045, x[..., :3] / 12.92, ((x[..., :3] + 0.055) / 1.055) ** 2.4)
    h, w = max(1, x.shape[0] // 2), max(1, x.shape[1] // 2)
    x = sum(x[np.minimum(np.arange(h) * 2 + j, x.shape[0] - 1)][:, np.minimum(np.arange(w) * 2 + i, x.shape[1] - 1)] for j in (0, 1) for i in (0, 1)) / 4
    if colour:
        x[..., :3] = np.where(x[..., :3] <= 0.0031308, x[..., :3] * 12.92, 1.055 * x[..., :3] ** (1 / 2.4) - 0.055)
    return (np.clip(x, 0, 1) * 255 + 0.5).astype(np.uint8)


def blocks(layers, edge, folder):
    """All layers in one picture, each filled up to whole blocks. The tools take pictures of up to 16384 pixels."""
    room = 16384 // (layers[0].shape[0] + edge)
    if len(layers) > room:
        parts = [blocks(layers[i:i + room], edge, folder) for i in range(0, len(layers), room)]
        return b''.join(data for data, _ in parts), np.mean([quality for _, quality in parts], axis=0)
    h, w = layers[0].shape[:2]
    fill = ((0, -h % edge), (0, -w % edge), (0, 0))
    sheet = np.vstack([np.pad(layer, fill, mode='edge') for layer in layers])
    source, packed, back = folder / 'in.png', folder / 'out.ktx', folder / 'back.png'
    Image.fromarray(sheet, 'RGBA').save(source)
    subprocess.run([CONVERTER, f'--compression_format=ASTC{edge}x{edge}', '--compressor=ARM', '--compression_quality=Highest', '--channel_weighting=Linear',
                    '--alpha_mode=Preserve', '--max_mipmaps=1', '--wrap_mode=Clamp', f'--output={packed}', str(source)],
                   check=True, capture_output=True)
    size = sheet.shape[0] // edge * (sheet.shape[1] // edge) * 16
    data = packed.read_bytes()[-size:]
    # The picture as the phone will see it.
    head = struct.pack('<I3B', 0x5CA1AB13, edge, edge, 1) + b''.join(n.to_bytes(3, 'little') for n in (sheet.shape[1], sheet.shape[0], 1))
    (folder / 'back.astc').write_bytes(head + data)
    subprocess.run(['sips', '-s', 'format', 'png', str(folder / 'back.astc'), '--out', str(back)], check=True, capture_output=True)
    error = np.asarray(Image.open(back).convert('RGBA')).astype(float) - sheet
    return data, [10 * np.log10(255 ** 2 / max(1e-9, (error[..., c] ** 2).mean())) for c in range(4)]


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name in sys.argv[1:] or TEXTURES:
        make, edge, colour, flip = TEXTURES[name]
        layers = [layer[::-1] for layer in make()] if flip else make()
        h, w = layers[0].shape[:2]
        levels = int(np.log2(max(w, h))) + 1
        out = [b'UCTX', struct.pack('<5I', edge, w, h, len(layers), levels)]
        with tempfile.TemporaryDirectory() as folder:
            for level in range(levels):
                data, quality = blocks(layers, edge, Path(folder))
                if level == 0:
                    print(name, f'{w}x{h}x{len(layers)}', 'PSNR of red, green, blue, alpha:', ' '.join(f'{q:.1f}' for q in quality))
                out.append(data)
                layers = [halved(layer, colour) for layer in layers]
        raw = b''.join(out)
        path = OUT / f'{name}.bin.gz'
        path.write_bytes(gzip.compress(raw, 9, mtime=0))
        print(f'  {len(raw) / 1e6:.1f} MB, {path.stat().st_size / 1e6:.1f} MB packed')


if __name__ == '__main__':
    main()
