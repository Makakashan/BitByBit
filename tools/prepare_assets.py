"""Copy the course input images into assets/img and draw the site icons.

Usage:
    python3 tools/prepare_assets.py /path/to/course/folder

Images are re-encoded through Pillow so that colour-management chunks
(gAMA, iCCP) are dropped and canvas pixels match the file values exactly.
Metropolis is stored already converted to 8-bit gray, the same way
ImageJ does it (Image > Type > 8-bit: round((R + G + B) / 3)).
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
IMG = ROOT / "assets" / "img"
ICONS = ROOT / "assets" / "icons"

# course file name -> (site file name, mode)
INPUTS = {
    "roze.png": ("roses.png", "L"),
    "Metropolis.png": ("metropolis-8bit.png", "avg"),
    "CalunTurynski.png": ("shroud.png", "L"),
    "bakterie.png": ("bacteria.png", "L"),
    "bakterie_krawedzie.png": ("bacteria-edges.png", "L"),
    "bakterieRGB.png": ("bacteria-rgb.png", "RGB"),
    "ptaki.png": ("birds.png", "L"),
    "ZnalezienieSali_modified.png": ("room.png", "RGB"),
}

# Logo: 3x3 pixels from light to dark, the last one orange (the hidden bit).
SHADES = [255, 200, 145, 200, 145, 95, 145, 95, None]
ORANGE = (240, 163, 74)


def convert(src: Path, mode: str) -> Image.Image:
    im = Image.open(src)
    if mode == "avg":
        rgb = np.asarray(im.convert("RGB"), dtype=np.float64)
        return Image.fromarray(np.floor(rgb.mean(axis=2) + 0.5).astype(np.uint8))
    return Image.fromarray(np.asarray(im.convert(mode)))


def logo_svg() -> str:
    cells = []
    for k, v in enumerate(SHADES):
        x, y = 6 + (k % 3) * 7, 6 + (k // 3) * 7
        fill = "#f0a34a" if v is None else f"rgb({v},{v},{v})"
        cells.append(f'<rect x="{x}" y="{y}" width="6" height="6" rx="1.2" fill="{fill}"/>')
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">'
            '<rect width="32" height="32" rx="8" fill="#0a0a0a"/>' + "".join(cells) + "</svg>\n")


def logo_png(size: int) -> Image.Image:
    s = size / 32
    im = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=8 * s, fill=(10, 10, 10, 255))
    for k, v in enumerate(SHADES):
        x, y = (6 + (k % 3) * 7) * s, (6 + (k // 3) * 7) * s
        fill = ORANGE + (255,) if v is None else (v, v, v, 255)
        d.rounded_rectangle([x, y, x + 6 * s, y + 6 * s], radius=1.2 * s, fill=fill)
    return im


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    course = Path(sys.argv[1])
    IMG.mkdir(parents=True, exist_ok=True)
    ICONS.mkdir(parents=True, exist_ok=True)

    for name, (out, mode) in INPUTS.items():
        convert(course / name, mode).save(IMG / out, optimize=True)
        print("img  ", out)

    (ICONS / "logo.svg").write_text(logo_svg())
    logo_png(32).save(ICONS / "favicon-32.png")
    logo_png(180).save(ICONS / "apple-touch-icon.png")
    print("icons logo.svg, favicon-32.png, apple-touch-icon.png")


if __name__ == "__main__":
    main()
