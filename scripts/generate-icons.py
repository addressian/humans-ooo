"""Export favicon, Apple touch, and PWA icons from public/favicon.svg.

The SVG is the source: a full-bleed #17161C square with the robot and person.
Raster sizes are the ones the site actually references. Requires rsvg-convert
(librsvg2-bin) and Pillow. The site build does not run this script.

    python3 scripts/generate-icons.py
    python3 scripts/generate-icons.py --contact-sheet /tmp/icon-contact-sheet.png

Maskable icons keep the same artwork when the subject already sits inside the
center 80% circle. Otherwise only that variant is scaled down, and the ink
background is filled back to the edge. This repo has no Android project, so
adaptive-icon foreground/background layers are not written.
"""

from __future__ import annotations

import argparse
import io
import math
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
SVG_PATH = ROOT / "public" / "favicon.svg"
ICON_DIR = ROOT / "public" / "icons"

INK = (0x17, 0x16, 0x1C)
BG_RECT = '<rect width="1024" height="1024" fill="#17161C"/>'
PROBE = 1024
SAFE_RADIUS_RATIO = 0.40
SHEET_BG = (236, 236, 240)
LABEL = (70, 68, 76)
INK_LABEL = (23, 22, 28)


def render_svg(svg: str, size: int) -> Image.Image:
    try:
        proc = subprocess.run(
            ["rsvg-convert", "-w", str(size), "-h", str(size)],
            input=svg.encode(),
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            check=False,
        )
    except FileNotFoundError as exc:
        raise SystemExit("需要 rsvg-convert（安装 librsvg2-bin）") from exc
    if proc.returncode != 0:
        message = proc.stderr.decode() or "rsvg-convert failed"
        raise SystemExit(message)
    image = Image.open(io.BytesIO(proc.stdout)).convert("RGBA")
    if image.size != (size, size):
        raise SystemExit(f"渲染尺寸是 {image.size}，期望 {(size, size)}")
    return image


def without_background(svg: str) -> str:
    if BG_RECT not in svg:
        raise SystemExit("favicon.svg 缺少铺满画布的 #17161C 背景矩形")
    return svg.replace(BG_RECT, "", 1)


def content_radius(image: Image.Image, alpha_threshold: int = 16) -> float:
    pixels = image.load()
    width, height = image.size
    cx = (width - 1) / 2
    cy = (height - 1) / 2
    max_radius = 0.0
    found = False
    for y in range(height):
        for x in range(width):
            if pixels[x, y][3] <= alpha_threshold:
                continue
            found = True
            max_radius = max(max_radius, math.hypot(x - cx, y - cy))
    if not found:
        raise SystemExit("图标里没有主体")
    return max_radius


def scaled_artwork(svg: str, scale: float) -> str:
    if scale == 1:
        return svg
    start = svg.find(BG_RECT)
    if start < 0:
        raise SystemExit("favicon.svg 缺少铺满画布的 #17161C 背景矩形")
    insert_at = start + len(BG_RECT)
    end = svg.rfind("</svg>")
    if end < insert_at:
        raise SystemExit("favicon.svg 没有结束标签")
    inner = svg[insert_at:end]
    wrapped = (
        f'<g transform="translate(512 512) scale({scale:.6f}) translate(-512 -512)">'
        f"{inner}</g>"
    )
    return svg[:insert_at] + wrapped + svg[end:]


def maskable_scale(svg: str) -> float:
    radius = content_radius(render_svg(without_background(svg), PROBE))
    limit = PROBE * SAFE_RADIUS_RATIO
    print(f"主体半径 {radius:.2f}px / {PROBE}，80% 安全圆半径 {limit:.2f}px")
    if radius <= limit:
        print("maskable 与 any 使用同一构图")
        return 1.0
    scale = (limit - 1) / radius
    print(f"maskable 单独缩小到 {scale:.4f}，背景仍铺满")
    return scale


def flatten(image: Image.Image) -> Image.Image:
    base = Image.new("RGB", image.size, INK)
    base.paste(image, mask=image.getchannel("A"))
    corners = (
        base.getpixel((0, 0)),
        base.getpixel((image.width - 1, image.height - 1)),
    )
    if any(pixel != INK for pixel in corners):
        raise SystemExit(f"{image.size} 四角不是 #17161C：{corners}")
    return base


def assert_inside_safe_circle(image: Image.Image) -> None:
    pixels = image.load()
    width, height = image.size
    cx = (width - 1) / 2
    cy = (height - 1) / 2
    limit = min(width, height) * SAFE_RADIUS_RATIO
    for y in range(height):
        for x in range(width):
            red, green, blue = pixels[x, y]
            if max(abs(red - INK[0]), abs(green - INK[1]), abs(blue - INK[2])) <= 18:
                continue
            if math.hypot(x - cx, y - cy) > limit + 0.5:
                raise SystemExit(f"{width} maskable 的主体在 {(x, y)} 超出 80% 安全圆")


def save_png(image: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, format="PNG", optimize=True)


def save_ico(images: list[Image.Image], path: Path) -> None:
    # Pillow drops frames larger than the image save() is called on.
    ordered = sorted(images, key=lambda image: image.width, reverse=True)
    ordered[0].save(
        path,
        format="ICO",
        sizes=[image.size for image in ordered],
        append_images=ordered[1:],
    )


def load_font(size: int) -> ImageFont.ImageFont | ImageFont.FreeTypeFont:
    for candidate in (
        "/usr/share/fonts/truetype/wqy/wqy-microhei.ttc",
        "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ):
        if Path(candidate).is_file():
            return ImageFont.truetype(candidate, size)
    return ImageFont.load_default()


def circle_mask(size: int) -> Image.Image:
    big = size * 4
    mask = Image.new("L", (big, big), 0)
    ImageDraw.Draw(mask).ellipse((1, 1, big - 2, big - 2), fill=255)
    return mask.resize((size, size), Image.Resampling.LANCZOS)


def squircle_mask(size: int, power: float = 5.0) -> Image.Image:
    big = size * 4
    mask = Image.new("L", (big, big), 0)
    pixels = mask.load()
    center = (big - 1) / 2
    radius = big / 2
    for y in range(big):
        for x in range(big):
            nx = (x - center) / radius
            ny = (y - center) / radius
            if abs(nx) ** power + abs(ny) ** power <= 1:
                pixels[x, y] = 255
    return mask.resize((size, size), Image.Resampling.LANCZOS)


def apply_mask(image: Image.Image, mask: Image.Image) -> Image.Image:
    rgba = image.convert("RGBA")
    rgba.putalpha(mask)
    return rgba


def with_safe_ring(image: Image.Image) -> Image.Image:
    marked = image.convert("RGBA")
    draw = ImageDraw.Draw(marked)
    margin = image.width * 0.10
    draw.ellipse(
        (margin, margin, image.width - margin - 1, image.height - margin - 1),
        outline=(255, 61, 80, 255),
        width=max(2, image.width // 80),
    )
    return marked


def build_contact_sheet(
    favicons: list[Image.Image],
    tiles: list[tuple[str, Image.Image]],
    out: Path,
) -> None:
    width = 1120
    sheet = Image.new("RGB", (width, 1400), SHEET_BG)
    draw = ImageDraw.Draw(sheet)
    title_font = load_font(28)
    body_font = load_font(16)
    label_font = load_font(15)
    draw.text((36, 28), "人类续命指南 · 图标", font=title_font, fill=INK_LABEL)
    draw.text(
        (36, 70),
        "全出血墨黑底。红圈是 maskable 的 80% 安全区；圆形和方圆是启动器遮罩。",
        font=body_font,
        fill=LABEL,
    )
    draw.text((36, 112), "favicon.ico　实际像素，以及最近邻放大", font=body_font, fill=INK_LABEL)

    y = 148
    x = 36
    zoom_height = 192
    for image in favicons:
        size = image.width
        zoom = {16: 8, 32: 6, 48: 4}[size]
        enlarged = image.resize((size * zoom, size * zoom), Image.Resampling.NEAREST)
        zoom_top = y + (zoom_height - enlarged.height) // 2
        sheet.paste(enlarged, (x + 64, zoom_top))
        sheet.paste(image, (x, zoom_top + enlarged.height - size))
        group_width = 64 + enlarged.width
        label = f"{size}×{size}"
        label_width = draw.textlength(label, font=label_font)
        draw.text((x + (group_width - label_width) / 2, y + zoom_height + 10), label, font=label_font, fill=LABEL)
        x += group_width + 40
    y = y + zoom_height + 48

    draw.text((36, y), "Apple 与 PWA　大图缩到 200px 显示，文件本身是标注的尺寸", font=body_font, fill=INK_LABEL)
    y += 36
    tile = 200
    gap = 24
    columns = 4
    row_width = columns * tile + (columns - 1) * gap
    left = (width - row_width) // 2
    for index, (label, image) in enumerate(tiles):
        column = index % columns
        row = index // columns
        origin_x = left + column * (tile + gap)
        origin_y = y + row * (tile + 44)
        preview = image.resize((tile, tile), Image.Resampling.LANCZOS)
        if preview.mode == "RGBA":
            sheet.paste(preview, (origin_x, origin_y), preview)
        else:
            sheet.paste(preview, (origin_x, origin_y))
        draw.text((origin_x, origin_y + tile + 8), label, font=label_font, fill=LABEL)
        last_bottom = origin_y + tile + 36

    out.parent.mkdir(parents=True, exist_ok=True)
    sheet.crop((0, 0, width, last_bottom + 28)).save(out, format="PNG", optimize=True)
    print(f"contact sheet {out}")


def main() -> None:
    parser = argparse.ArgumentParser(description="从 public/favicon.svg 导出站点用到的图标")
    parser.add_argument("--contact-sheet", type=Path, help="另存一张尺寸和遮罩预览图")
    args = parser.parse_args()

    svg = SVG_PATH.read_text(encoding="utf-8")
    scale = maskable_scale(svg)
    mask_svg = scaled_artwork(svg, scale)

    favicons = [flatten(render_svg(svg, size)) for size in (16, 32, 48)]
    save_ico(favicons, ROOT / "public" / "favicon.ico")
    apple = flatten(render_svg(svg, 180))
    save_png(apple, ROOT / "public" / "apple-touch-icon.png")

    any_icons: dict[int, Image.Image] = {}
    mask_icons: dict[int, Image.Image] = {}
    for size in (192, 512):
        any_icon = flatten(render_svg(svg, size))
        mask_icon = flatten(render_svg(mask_svg, size))
        assert_inside_safe_circle(mask_icon)
        save_png(any_icon, ICON_DIR / f"icon-{size}.png")
        save_png(mask_icon, ICON_DIR / f"icon-maskable-{size}.png")
        any_icons[size] = any_icon
        mask_icons[size] = mask_icon

    print("wrote favicon.ico, apple-touch-icon.png, icons/icon-{192,512}.png, icons/icon-maskable-{192,512}.png")

    if args.contact_sheet:
        tiles = [
            ("180 apple-touch", apple),
            ("192 any", any_icons[192]),
            ("512 any", any_icons[512]),
            ("192 安全圆", with_safe_ring(any_icons[192])),
            ("192 圆形遮罩", apply_mask(mask_icons[192], circle_mask(192))),
            ("192 方圆遮罩", apply_mask(mask_icons[192], squircle_mask(192))),
            ("512 圆形遮罩", apply_mask(mask_icons[512], circle_mask(512))),
            ("512 方圆遮罩", apply_mask(mask_icons[512], squircle_mask(512))),
        ]
        build_contact_sheet(favicons, tiles, args.contact_sheet)


if __name__ == "__main__":
    main()
