"""Opens the aerial rasters written by fetch_satellite_ucsd.mjs, registered to the world square.

An ArcGIS export keeps its pixels square in degrees. The first download asked for a square image of a box that is
narrower in latitude than in longitude, so the server widened the latitudes and every feature came back squeezed to
84% towards z = 250 (a tennis court 20 m long, a road at the campus edge 190 m out of place). Such a file is square;
its middle band is the requested box. Files fetched since then are wider than they are tall and hold only the box.
"""
from PIL import Image

LAT_PER_LON = 93480.0 / 110900.0  # degrees of latitude per degree of longitude over an equal distance


def open_naip(path, size=None, resample=Image.Resampling.BICUBIC):
    """RGB image of the world square, `size` pixels a side (default: the raster's width)."""
    image = Image.open(path).convert("RGB")
    width, height = image.size
    band = height * LAT_PER_LON if width == height else height
    top = (height - band) / 2
    return image.resize((size or width,) * 2, resample, box=(0, top, width, top + band))
