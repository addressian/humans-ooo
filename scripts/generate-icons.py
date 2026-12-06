"""Placeholder icons for 人类续命指南. Requires Pillow and a CJK font. Not used by the site build."""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

FONT = "/usr/share/fonts/truetype/droid/DroidSansFallbackFull.ttf"
OUT = Path(__file__).resolve().parents[1] / "public" / "icons"
RED = (215, 26, 27, 255)
CREAM = (255, 247, 242, 255)
INK = (31, 31, 34, 255)


def draw_icon(size: int, maskable: bool) -> Image.Image:
    image = Image.new("RGBA", (size, size), RED)
    draw = ImageDraw.Draw(image)
    ratio = 0.62 if maskable else 0.76
    diameter = int(size * ratio)
    margin = (size - diameter) // 2
    box = (margin, margin, margin + diameter, margin + diameter)
    draw.ellipse(box, fill=CREAM)
    ring = max(2, size // 48)
    draw.ellipse(box, outline=RED, width=ring)
    font_top = ImageFont.truetype(FONT, int(size * (0.13 if maskable else 0.15)))
    font_bottom = ImageFont.truetype(FONT, int(size * (0.105 if maskable else 0.12)))
    center = size / 2
    gap = size * (0.09 if maskable else 0.1)
    draw.text((center, center - gap), "人类", font=font_top, fill=INK, anchor="mm")
    draw.text((center, center + gap), "续命指南", font=font_bottom, fill=INK, anchor="mm")
    return image


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for size in (192, 512):
        draw_icon(size, maskable=False).save(OUT / f"icon-{size}.png")
        draw_icon(size, maskable=True).save(OUT / f"icon-maskable-{size}.png")


if __name__ == "__main__":
    main()
