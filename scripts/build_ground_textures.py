#!/usr/bin/env python3
"""Packs CC0 ground scans into the detail layers that src/engine/groundDetail.ts samples.

Every layer becomes four fields: brightness relative to the local mean, the two horizontal parts of the normal,
and the red to green balance. The shader supplies the colours, so a layer never carries a campus-wide tint, and
broad blotches are filtered out because they would betray the repeat. The shader samples the layers on a
triangular lattice with a random offset and rotation per cell, so no tile can show.

Sources (all CC0):
  lawn      ambientCG Grass004          https://ambientcg.com/view?id=Grass004
  mulch     Poly Haven wood_chip_path   https://polyhaven.com/a/wood_chip_path
  duff      Poly Haven forest_leaves_04 https://polyhaven.com/a/forest_leaves_04
  dry       Poly Haven withered_grass   https://polyhaven.com/a/withered_grass
  gravel    Poly Haven gravelly_sand    https://polyhaven.com/a/gravelly_sand
  rock      Poly Haven sandstone_cracks https://polyhaven.com/a/sandstone_cracks

    python3 scripts/build_ground_textures.py <directory with NAME_Diffuse.jpg and NAME_nor_gl.jpg>
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd

SIZE = 1024
LAYERS = ['Grass004', 'wood_chip_path', 'forest_leaves_04', 'withered_grass', 'gravelly_sand', 'sandstone_cracks']
OUT = Path(__file__).resolve().parent.parent / 'public/textures/ground'


def read(path):
    return np.asarray(Image.open(path).convert('RGB').resize((SIZE, SIZE), Image.Resampling.LANCZOS)).astype(float) / 255


def main():
    source = Path(sys.argv[1])
    OUT.mkdir(parents=True, exist_ok=True)
    surface, chroma = [], []
    for name in LAYERS:
        colour = read(source / f'{name}_Diffuse.jpg') ** 2.2
        normal = read(source / f'{name}_nor_gl.jpg') * 2 - 1
        light = colour @ (0.2126, 0.7152, 0.0722)
        broad = nd.gaussian_filter(light, SIZE / 9, mode='wrap')
        ratio = light / (broad ** 0.8 * light.mean() ** 0.2)
        ratio /= ratio.mean()
        tone = np.log(np.maximum(colour[..., 0], 1e-3) / np.maximum(colour[..., 1], 1e-3))
        tone -= nd.gaussian_filter(tone, SIZE / 9, mode='wrap')
        warm = np.clip(0.5 + tone / (4.5 * tone.std()), 0, 1)
        # Square root spreads the 8 bits over the dark gaps between blades and chips.
        surface.append(np.dstack([np.sqrt(np.clip(ratio / 3, 0, 1)), normal[..., 0] * 0.5 + 0.5, normal[..., 1] * 0.5 + 0.5]))
        chroma.append(warm)
        print(f'{name}: contrast {ratio.std():.2f}, chroma {tone.std():.3f}')
    while len(chroma) % 3:
        chroma.append(np.full((SIZE, SIZE), 0.5))
    save = lambda array, name, quality: Image.fromarray((np.clip(array, 0, 1) * 255 + 0.5).astype(np.uint8)).save(OUT / name, quality=quality, method=6)
    save(np.vstack(surface), 'surface.webp', 82)
    save(np.vstack([np.dstack(chroma[i:i + 3]) for i in range(0, len(chroma), 3)]), 'chroma.webp', 70)
    print({p.name: p.stat().st_size for p in OUT.glob('*.webp')})


if __name__ == '__main__':
    main()
