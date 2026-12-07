"""Footer landscape: splits ST's two black-and-white hill photos into a sky layer and a
hills layer (with transparency), so the Gooplabb logo can stand between them.

Run from the project folder:  python scripts/footer-scene.py
Needs numpy, scipy and Pillow. Reads assets/footer/landscape-{dark,light}.jpg,
writes public/footer/{sky,hills}-{dark,light}.webp
"""
import os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, median_filter

TOP = 120            # crop: drop the plain sky above this row
FADE = 0.55          # top share of the crop that fades into the page colour (long, so it never looks like an edge)
PAGE = {"dark": 0, "light": 246}
SRC = os.path.join("assets", "footer")
OUT = os.path.join("public", "footer")

def ridge_line(gray):
    """Per column, the row where the hills start: the lowest bright (sky or cloud) pixel in the horizon band."""
    g = gaussian_filter(gray, 2.0)
    h, w = g.shape
    band = slice(850, 1200)
    sky = g[band] >= 55
    rows = np.arange(850, 1200)[:, None]
    lowest = np.where(sky, rows, 0).max(axis=0)
    lowest = median_filter(lowest.astype(float), size=9)
    return gaussian_filter(lowest, 1.5) + 1.0

def main():
    os.makedirs(OUT, exist_ok=True)
    # The lighter photo has the clearer edge between sky and hills; both photos share one framing.
    light = np.array(Image.open(os.path.join(SRC, "landscape-light.jpg")).convert("L")).astype(float)
    ridge = ridge_line(light)
    h, w = light.shape
    rows = np.arange(h)[:, None]
    alpha = np.clip((rows - ridge[None, :]) / 1.5 + 0.5, 0, 1)  # soft 1–2 px edge
    for theme in ("dark", "light"):
        img = np.array(Image.open(os.path.join(SRC, f"landscape-{theme}.jpg")).convert("L")).astype(float)
        sky = img[TOP:].copy()
        ch = sky.shape[0]
        t = np.clip(np.arange(ch) / (FADE * ch), 0, 1)
        t = t ** 3 * (t * (t * 6 - 15) + 10)  # smootherstep: eases in and out with no visible start
        t = (t ** 1.4)[:, None]               # spend longer near the page colour
        sky = PAGE[theme] * (1 - t) + sky * t
        sky += (np.random.default_rng(5).random(sky.shape) - 0.5) * 1.5  # dither, so the fade doesn't band
        Image.fromarray(np.clip(sky, 0, 255).astype(np.uint8), "L").convert("RGB").save(
            os.path.join(OUT, f"sky-{theme}.webp"), quality=84, method=6)
        hills = img[TOP:]
        a = (alpha[TOP:] * 255).astype(np.uint8)
        rgba = np.dstack([hills, hills, hills, a]).astype(np.uint8)
        Image.fromarray(rgba, "RGBA").save(os.path.join(OUT, f"hills-{theme}.webp"), quality=86, method=6)
    print("ridge rows:", int(ridge.min()), "to", int(ridge.max()), "| scene size:", w, "x", h - TOP)

if __name__ == "__main__":
    main()
