"""Build every ScribeHydra icon from the master logo.

Usage:
  python scripts/make-icons.py                 # regenerate from public/scribehydra-logo.png
  python scripts/make-icons.py --master SRC    # first rebuild the master from the raw
                                               # black-background artwork SRC (jpg/png)
"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageChops

ROOT = Path(__file__).resolve().parent.parent
MASTER = ROOT / "public" / "scribehydra-logo.png"
ASSETS = ROOT / "electron" / "assets"
PUBLIC = ROOT / "public"
RESAMPLE = Image.LANCZOS


def build_master(src):
    im = Image.open(src).convert("RGB")
    w, h = im.size
    dark = im.point(lambda v: 255 if v <= 22 else 0).convert("L")
    dark = ImageChops.lighter(dark, Image.new("L", im.size, 0))
    # near-black mask: 255 where all channels are dark
    r, g, b = im.split()
    mx = ImageChops.lighter(ImageChops.lighter(r, g), b)
    mask = mx.point(lambda v: 255 if v <= 22 else 0)
    # flood fill from every border pixel; only outside-connected black becomes 128
    border = [(x, 0) for x in range(w)] + [(x, h - 1) for x in range(w)] + \
             [(0, y) for y in range(h)] + [(w - 1, y) for y in range(h)]
    for p in border:
        if mask.getpixel(p) == 255:
            ImageDraw.floodfill(mask, p, 128)
    alpha = mask.point(lambda v: 0 if v == 128 else 255)
    alpha = alpha.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1))
    rgba = im.convert("RGBA")
    rgba.putalpha(alpha)
    box = alpha.point(lambda v: 255 if v > 8 else 0).getbbox()
    rgba = rgba.crop(box)
    cw, ch = rgba.size
    side = int(round(max(cw, ch) * 1.08))  # ~4% padding each side
    sq = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    sq.paste(rgba, ((side - cw) // 2, (side - ch) // 2))
    sq = sq.resize((1024, 1024), RESAMPLE)
    sq.save(MASTER, optimize=True)


def sized(master, n):
    return master.resize((n, n), RESAMPLE)


def tray_mark(master):
    # The whole logo reads best in the tray (the heads alone were too small),
    # so shrink it to 32px with a light sharpen to keep the three colours crisp.
    return sized(master, 32).filter(ImageFilter.UnsharpMask(radius=0.6, percent=140, threshold=2))


def main():
    if "--master" in sys.argv:
        build_master(sys.argv[sys.argv.index("--master") + 1])
    master = Image.open(MASTER).convert("RGBA")
    assert master.size == (1024, 1024)
    ASSETS.mkdir(parents=True, exist_ok=True)
    sized(master, 256).save(ASSETS / "icon.png", optimize=True)
    master.save(ASSETS / "icon.ico", sizes=[(s, s) for s in (16, 24, 32, 48, 64, 128, 256)])
    tray_mark(master).save(ASSETS / "tray.png", optimize=True)
    sized(master, 128).save(PUBLIC / "favicon.png", optimize=True)
    master.save(PUBLIC / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])


if __name__ == "__main__":
    main()
